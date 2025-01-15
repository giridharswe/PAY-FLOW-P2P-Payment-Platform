import { pgTable, text, timestamp, boolean, bigint, index, uniqueIndex } from "drizzle-orm/pg-core"

// --- Better Auth required tables -------------------------------------------
// Column names are camelCase to match Better Auth's defaults. Do not rename.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
})

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expiresAt").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
})

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: timestamp("accessTokenExpiresAt"),
  refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("createdAt").notNull().defaultNow(),
  updatedAt: timestamp("updatedAt").notNull().defaultNow(),
})

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow(),
  updatedAt: timestamp("updatedAt").defaultNow(),
})

// --- App tables ------------------------------------------------------------
// Mirrors the "Account svc" (wallets/balances), "Transaction svc" (transfers),
// and "Ledger svc" (double-entry) from the architecture diagram.

// Each user has one wallet. Balance is stored in integer cents to avoid
// floating-point errors — the cardinal rule of money handling.
export const wallet = pgTable(
  "wallet",
  {
    id: text("id").primaryKey(),
    userId: text("userId").notNull(),
    balanceCents: bigint("balanceCents", { mode: "number" }).notNull().default(0),
    currency: text("currency").notNull().default("USD"),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
    updatedAt: timestamp("updatedAt").notNull().defaultNow(),
  },
  (t) => ({
    userIdx: uniqueIndex("idx_wallet_user").on(t.userId),
  }),
)

// A transfer is the business-level record of money moving between two users.
// `idempotencyKey` is UNIQUE: replaying the same request is a no-op, which is
// how we guarantee a client retry (or double-click) never double-charges.
export const transfer = pgTable(
  "transfer",
  {
    id: text("id").primaryKey(),
    senderUserId: text("senderUserId").notNull(),
    receiverUserId: text("receiverUserId").notNull(),
    amountCents: bigint("amountCents", { mode: "number" }).notNull(),
    currency: text("currency").notNull().default("USD"),
    note: text("note"),
    status: text("status").notNull().default("completed"),
    idempotencyKey: text("idempotencyKey").notNull().unique(),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (t) => ({
    partiesIdx: index("idx_transfer_parties").on(t.senderUserId, t.receiverUserId, t.createdAt),
  }),
)

// Double-entry ledger: every transfer produces exactly two rows — a debit on
// the sender's wallet and a credit on the receiver's. The sum of all entries
// for a transfer is always zero, which is the invariant that keeps the books
// balanced and auditable.
export const ledgerEntry = pgTable(
  "ledger_entry",
  {
    id: text("id").primaryKey(),
    transferId: text("transferId").notNull(),
    walletId: text("walletId").notNull(),
    userId: text("userId").notNull(),
    direction: text("direction").notNull(), // "debit" | "credit"
    amountCents: bigint("amountCents", { mode: "number" }).notNull(),
    balanceAfterCents: bigint("balanceAfterCents", { mode: "number" }).notNull(),
    createdAt: timestamp("createdAt").notNull().defaultNow(),
  },
  (t) => ({
    userIdx: index("idx_ledger_user").on(t.userId, t.createdAt),
  }),
)
