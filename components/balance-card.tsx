"use client"

import { useState, useTransition } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { addDemoFunds } from "@/app/actions/payments"
import { formatCents } from "@/lib/money"
import { toast } from "sonner"
import { Plus, TrendingUp } from "lucide-react"

export function BalanceCard({ balanceCents, currency }: { balanceCents: number; currency: string }) {
  const [pending, startTransition] = useTransition()
  const [optimisticBalance, setOptimisticBalance] = useState(balanceCents)

  const handleAddFunds = () => {
    startTransition(async () => {
      const res = await addDemoFunds(50_000)
      if (res.ok) {
        setOptimisticBalance(res.newBalanceCents)
        toast.success("Added $500.00 in demo funds")
      } else {
        toast.error(res.error)
      }
    })
  }

  return (
    <Card className="relative overflow-hidden bg-primary p-6 text-primary-foreground">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-primary-foreground/80">Available balance</p>
          <p className="mt-2 font-mono text-4xl font-semibold tracking-tight tabular-nums">
            {formatCents(optimisticBalance, currency)}
          </p>
          <p className="mt-1 text-xs text-primary-foreground/70">{currency} · Wallet ledger settled</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-foreground/15">
          <TrendingUp className="h-5 w-5" />
        </div>
      </div>

      <Button
        variant="secondary"
        size="sm"
        className="mt-6"
        onClick={handleAddFunds}
        disabled={pending}
      >
        <Plus className="h-4 w-4" />
        {pending ? "Adding..." : "Add demo funds"}
      </Button>
    </Card>
  )
}
