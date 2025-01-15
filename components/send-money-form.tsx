"use client"

import type React from "react"
import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { sendMoney } from "@/app/actions/payments"
import { parseDollarsToCents, formatCents } from "@/lib/money"
import { toast } from "sonner"
import { Send } from "lucide-react"

type Recipient = { id: string; name: string; email: string }

export function SendMoneyForm({ recipients }: { recipients: Recipient[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [recipientId, setRecipientId] = useState("")
  const [amount, setAmount] = useState("")
  const [note, setNote] = useState("")

  // One idempotency key represents one "intent to pay". It's reused across
  // retries (so a double-click or network retry can't double-charge) and only
  // rotated after a transfer actually succeeds. Generated on the client to
  // avoid a server/client hydration mismatch.
  const [idempotencyKey, setIdempotencyKey] = useState("")
  useEffect(() => {
    setIdempotencyKey(crypto.randomUUID())
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!recipientId) return toast.error("Choose a recipient.")
    const cents = parseDollarsToCents(amount)
    if (cents === null || cents <= 0) return toast.error("Enter a valid amount.")
    if (!idempotencyKey) return

    startTransition(async () => {
      const res = await sendMoney({
        recipientUserId: recipientId,
        amountCents: cents,
        note: note || undefined,
        idempotencyKey,
      })

      if (!res.ok) {
        toast.error(res.error)
        return
      }

      if (res.duplicate) {
        toast.info("Duplicate ignored — this transfer was already processed.")
      } else {
        toast.success(`Sent ${formatCents(cents)} · balance ${formatCents(res.newBalanceCents)}`)
      }

      // New intent → new key. Reset the form.
      setIdempotencyKey(crypto.randomUUID())
      setAmount("")
      setNote("")
      setRecipientId("")
      router.refresh()
    })
  }

  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold tracking-tight text-foreground">Send money</h2>
      <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
        Transfers post atomically as a debit/credit pair on the double-entry ledger.
      </p>

      {recipients.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dashed border-border bg-muted/40 p-4 text-sm text-muted-foreground">
          No other users yet. Open this app in another browser and sign up a second account to send a transfer.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="recipient">Recipient</Label>
            <Select value={recipientId} onValueChange={setRecipientId}>
              <SelectTrigger id="recipient">
                <SelectValue placeholder="Select a person" />
              </SelectTrigger>
              <SelectContent>
                {recipients.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name} · {r.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="amount">Amount (USD)</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                $
              </span>
              <Input
                id="amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-7 font-mono tabular-nums"
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="note">Note (optional)</Label>
            <Input
              id="note"
              placeholder="Dinner, rent, etc."
              value={note}
              maxLength={140}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <Button type="submit" disabled={pending} className="w-full">
            <Send className="h-4 w-4" />
            {pending ? "Processing..." : "Send transfer"}
          </Button>

          <p className="text-center font-mono text-[11px] text-muted-foreground">
            idempotency-key: {idempotencyKey ? `${idempotencyKey.slice(0, 8)}…` : "generating…"}
          </p>
        </form>
      )}
    </Card>
  )
}
