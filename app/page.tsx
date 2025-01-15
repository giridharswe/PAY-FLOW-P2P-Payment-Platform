import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { getDashboardData, listRecipients } from "@/app/actions/payments"
import { DashboardHeader } from "@/components/dashboard-header"
import { BalanceCard } from "@/components/balance-card"
import { SendMoneyForm } from "@/components/send-money-form"
import { TransactionsList } from "@/components/transactions-list"

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect("/sign-in")

  const [data, recipients] = await Promise.all([getDashboardData(), listRecipients()])

  return (
    <div className="min-h-svh bg-background">
      <DashboardHeader name={data.me.name} email={data.me.email} />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground text-balance">
            Welcome back, {data.me.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
            Send peer-to-peer payments backed by an ACID double-entry ledger.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-1">
            <BalanceCard balanceCents={data.balanceCents} currency={data.currency} />
            <SendMoneyForm recipients={recipients} />
          </div>
          <div className="lg:col-span-2">
            <TransactionsList entries={data.entries} currency={data.currency} />
          </div>
        </div>
      </main>
    </div>
  )
}
