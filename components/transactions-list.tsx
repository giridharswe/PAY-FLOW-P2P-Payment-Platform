import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { formatCents } from "@/lib/money"
import type { DashboardData } from "@/app/actions/payments"
import { ArrowDownLeft, ArrowUpRight, Receipt } from "lucide-react"

export function TransactionsList({ entries, currency }: { entries: DashboardData["entries"]; currency: string }) {
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">Ledger activity</h2>
        <Badge variant="secondary" className="font-mono text-xs">
          {entries.length} entries
        </Badge>
      </div>
      <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
        Each transfer writes one debit and one credit. Your view shows the entry that hit your wallet.
      </p>

      {entries.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 py-12 text-center">
          <Receipt className="h-6 w-6 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No transactions yet.</p>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-border">
          {entries.map((e) => {
            const isCredit = e.direction === "credit"
            return (
              <li key={e.id} className="flex items-center gap-3 py-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isCredit ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground"
                  }`}
                >
                  {isCredit ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {isCredit ? "From " : "To "}
                    {e.counterpartyName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {e.note || (isCredit ? "Received" : "Sent")} ·{" "}
                    {new Date(e.createdAt).toLocaleString("en-US", {
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      isCredit ? "text-primary" : "text-foreground"
                    }`}
                  >
                    {isCredit ? "+" : "−"}
                    {formatCents(e.amountCents, currency)}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    bal {formatCents(e.balanceAfterCents, currency)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
