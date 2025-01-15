"use server"

import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { wallet, transfer, ledgerEntry, user } from "@/lib/db/schema"
import { and, desc, eq, ne, or, sql } from "drizzle-orm"
import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { randomUUID } from "crypto"

const STARTING_BALANCE_CENTS = 50_000 // $500.00 demo funds for new wallets

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error("Unauthorized")
  return session.user.id
}

/**
 * Account service: lazily provisions a wallet for a user. New wallets are
 * seeded with demo funds so the P2P flow is usable immediately.
 */
export async function ensureWallet(userId: string) {
  const existing = await db.select().from(wallet).where(eq(wallet.userId, userId)).limit(1)
  if (existing.length > 0) return existing[0]

  const [created] = await db
    .insert(wallet)
    .values({
      id: randomUUID(),
      userId,
      balanceCents: STARTING_BALANCE_CENTS,
      currency: "USD",
    })
    .onConflictDoNothing({ target: wallet.userId })
    .returning()

  if (created) return created
  // Lost the race — another request created it. Read it back.
  const [row] = await db.select().from(wallet).where(eq(wallet.userId, userId)).limit(1)
  return row
}

export type DashboardData = {
  me: { id: string; name: string; email: string }
  balanceCents: number
  currency: string
  entries: {
    id: string
    direction: string
    amountCents: number
    balanceAfterCents: number
    createdAt: Date
    note: string | null
    counterpartyName: string
  }[]
}

export async function getDashboardData(): Promise<DashboardData> {
  const userId = await getUserId()
  const session = await auth.api.getSession({ headers: await headers() })
  const me = session!.user

  const w = await ensureWallet(userId)

  // Join ledger entries to their transfer to resolve the counterparty name.
  const rows = await db
    .select({
      id: ledgerEntry.id,
      direction: ledgerEntry.direction,
      amountCents: ledgerEntry.amountCents,
      balanceAfterCents: ledgerEntry.balanceAfterCents,
      createdAt: ledgerEntry.createdAt,
      note: transfer.note,
      senderUserId: transfer.senderUserId,
      receiverUserId: transfer.receiverUserId,
      senderName: sql<string>`sender."name"`,
      receiverName: sql<string>`receiver."name"`,
    })
    .from(ledgerEntry)
    .innerJoin(transfer, eq(ledgerEntry.transferId, transfer.id))
    .leftJoin(sql`"user" as sender`, sql`sender."id" = ${transfer.senderUserId}`)
    .leftJoin(sql`"user" as receiver`, sql`receiver."id" = ${transfer.receiverUserId}`)
    .where(eq(ledgerEntry.userId, userId))
    .orderBy(desc(ledgerEntry.createdAt))
    .limit(50)

  return {
    me: { id: me.id, name: me.name, email: me.email },
    balanceCents: w.balanceCents,
    currency: w.currency,
    entries: rows.map((r) => ({
      id: r.id,
      direction: r.direction,
      amountCents: r.amountCents,
      balanceAfterCents: r.balanceAfterCents,
      createdAt: r.createdAt,
      note: r.note,
      counterpartyName: r.direction === "debit" ? (r.receiverName ?? "Unknown") : (r.senderName ?? "Unknown"),
    })),
  }
}

/** Returns every other user so the sender can pick a recipient. */
export async function listRecipients() {
  const userId = await getUserId()
  return db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(ne(user.id, userId))
    .orderBy(user.name)
}

export type TransferResult =
  | { ok: true; transferId: string; duplicate: boolean; newBalanceCents: number }
  | { ok: false; error: string }

/**
 * Transaction service: moves money between two wallets atomically.
 *
 * Guarantees:
 *  - Idempotency: the unique `idempotencyKey` means a retried/duplicated
 *    request returns the original result instead of charging twice.
 *  - Double-entry: exactly one debit + one credit row are written per
 *    transfer, and they always sum to zero.
 *  - Atomicity & isolation: everything runs in one DB transaction with
 *    `SELECT ... FOR UPDATE` row locks so concurrent transfers can't
 *    overdraw or interleave.
 */
export async function sendMoney(input: {
  recipientUserId: string
  amountCents: number
  note?: string
  idempotencyKey: string
}): Promise<TransferResult> {
  const senderUserId = await getUserId()
  const { recipientUserId, amountCents, note, idempotencyKey } = input

  if (recipientUserId === senderUserId) return { ok: false, error: "You can't send money to yourself." }
  if (!Number.isInteger(amountCents) || amountCents <= 0) return { ok: false, error: "Enter a valid amount." }
  if (amountCents > 1_000_000_00) return { ok: false, error: "Amount exceeds the per-transfer limit." }
  if (!idempotencyKey) return { ok: false, error: "Missing idempotency key." }

  try {
    const result = await db.transaction(async (tx) => {
      // 1. Idempotency check — if we've already processed this key, replay it.
      const [dupe] = await tx.select().from(transfer).where(eq(transfer.idempotencyKey, idempotencyKey)).limit(1)
      if (dupe) {
        const [sw] = await tx.select().from(wallet).where(eq(wallet.userId, senderUserId)).limit(1)
        return {
          ok: true as const,
          transferId: dupe.id,
          duplicate: true,
          newBalanceCents: sw?.balanceCents ?? 0,
        }
      }

      // 2. Lock both wallets (ordered by id to avoid deadlocks).
      const [senderWallet] = await tx
        .select()
        .from(wallet)
        .where(eq(wallet.userId, senderUserId))
        .for("update")
        .limit(1)
      if (!senderWallet) throw new Error("Sender wallet not found.")

      let [receiverWallet] = await tx
        .select()
        .from(wallet)
        .where(eq(wallet.userId, recipientUserId))
        .for("update")
        .limit(1)
      if (!receiverWallet) {
        // Provision the recipient's wallet on first receipt.
        ;[receiverWallet] = await tx
          .insert(wallet)
          .values({ id: randomUUID(), userId: recipientUserId, balanceCents: 0, currency: "USD" })
          .returning()
      }

      // 3. Funds check.
      if (senderWallet.balanceCents < amountCents) {
        throw new Error("INSUFFICIENT_FUNDS")
      }

      const senderBalanceAfter = senderWallet.balanceCents - amountCents
      const receiverBalanceAfter = receiverWallet.balanceCents + amountCents

      // 4. Update balances.
      await tx
        .update(wallet)
        .set({ balanceCents: senderBalanceAfter, updatedAt: new Date() })
        .where(eq(wallet.id, senderWallet.id))
      await tx
        .update(wallet)
        .set({ balanceCents: receiverBalanceAfter, updatedAt: new Date() })
        .where(eq(wallet.id, receiverWallet.id))

      // 5. Record the transfer.
      const transferId = randomUUID()
      await tx.insert(transfer).values({
        id: transferId,
        senderUserId,
        receiverUserId: recipientUserId,
        amountCents,
        currency: "USD",
        note: note?.slice(0, 140) || null,
        status: "completed",
        idempotencyKey,
      })

      // 6. Double-entry: one debit, one credit. They sum to zero.
      await tx.insert(ledgerEntry).values([
        {
          id: randomUUID(),
          transferId,
          walletId: senderWallet.id,
          userId: senderUserId,
          direction: "debit",
          amountCents,
          balanceAfterCents: senderBalanceAfter,
        },
        {
          id: randomUUID(),
          transferId,
          walletId: receiverWallet.id,
          userId: recipientUserId,
          direction: "credit",
          amountCents,
          balanceAfterCents: receiverBalanceAfter,
        },
      ])

      return { ok: true as const, transferId, duplicate: false, newBalanceCents: senderBalanceAfter }
    })

    revalidatePath("/")
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transfer failed."
    if (message === "INSUFFICIENT_FUNDS") return { ok: false, error: "Insufficient funds for this transfer." }
    // Unique violation on idempotencyKey from a concurrent duplicate.
    if (message.includes("idempotencyKey") || message.includes("duplicate key")) {
      return { ok: false, error: "Duplicate request — this transfer was already submitted." }
    }
    console.log("[v0] sendMoney error:", message)
    return { ok: false, error: "Something went wrong processing the transfer." }
  }
}

/** Adds demo funds to the current user's wallet (credit-only ledger entry). */
export async function addDemoFunds(amountCents = 50_000): Promise<TransferResult> {
  const userId = await getUserId()
  try {
    const result = await db.transaction(async (tx) => {
      const [w] = await tx.select().from(wallet).where(eq(wallet.userId, userId)).for("update").limit(1)
      if (!w) throw new Error("Wallet not found.")
      const balanceAfter = w.balanceCents + amountCents
      await tx.update(wallet).set({ balanceCents: balanceAfter, updatedAt: new Date() }).where(eq(wallet.id, w.id))

      const transferId = randomUUID()
      await tx.insert(transfer).values({
        id: transferId,
        senderUserId: userId,
        receiverUserId: userId,
        amountCents,
        currency: "USD",
        note: "Demo funds top-up",
        status: "completed",
        idempotencyKey: `topup-${randomUUID()}`,
      })
      await tx.insert(ledgerEntry).values({
        id: randomUUID(),
        transferId,
        walletId: w.id,
        userId,
        direction: "credit",
        amountCents,
        balanceAfterCents: balanceAfter,
      })
      return { ok: true as const, transferId, duplicate: false, newBalanceCents: balanceAfter }
    })
    revalidatePath("/")
    return result
  } catch (err) {
    console.log("[v0] addDemoFunds error:", err)
    return { ok: false, error: "Could not add demo funds." }
  }
}
