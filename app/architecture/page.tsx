import type React from "react"
import Link from "next/link"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Wallet,
  ShieldCheck,
  ArrowLeftRight,
  BookOpen,
  Bell,
  Radio,
  Database,
  Zap,
  ArrowDown,
  Monitor,
  ArrowLeft,
} from "lucide-react"

export const metadata = {
  title: "Architecture — PayFlow",
  description: "Event-driven microservice architecture of the PayFlow distributed P2P payment system.",
}

const services = [
  { icon: Wallet, name: "Account svc", desc: "Wallets, balances" },
  { icon: ArrowLeftRight, name: "Transaction svc", desc: "Transfers, saga" },
  { icon: BookOpen, name: "Ledger svc", desc: "Double-entry" },
  { icon: Bell, name: "Notification svc", desc: "Async alerts" },
]

const concepts = [
  {
    icon: BookOpen,
    title: "Double-entry ledger",
    body: "Every transfer writes exactly one debit and one credit row. The pair always sums to zero, so the books are self-auditing and balances can be reconstructed from history.",
  },
  {
    icon: ShieldCheck,
    title: "Idempotent transfers",
    body: "Each payment carries a unique idempotency key. Retries and double-clicks hit the same key and replay the original result instead of charging twice.",
  },
  {
    icon: Zap,
    title: "Atomic & isolated",
    body: "Money movement runs inside a single DB transaction with row-level locks (SELECT … FOR UPDATE), preventing overdrafts and lost updates under concurrency.",
  },
  {
    icon: Database,
    title: "Integer-cents money",
    body: "Balances are stored as integer cents, never floats — eliminating rounding drift that would otherwise corrupt financial totals.",
  },
]

function Box({
  icon: Icon,
  title,
  subtitle,
  tone,
}: {
  icon: React.ElementType
  title: string
  subtitle: string
  tone: "frontend" | "gateway" | "service" | "bus" | "store"
}) {
  const tones: Record<string, string> = {
    frontend: "bg-chart-4/10 border-chart-4/30 text-foreground",
    gateway: "bg-chart-4/10 border-chart-4/30 text-foreground",
    service: "bg-primary/10 border-primary/30 text-foreground",
    bus: "bg-chart-3/15 border-chart-3/40 text-foreground",
    store: "bg-muted border-border text-foreground",
  }
  const iconTones: Record<string, string> = {
    frontend: "text-chart-4",
    gateway: "text-chart-4",
    service: "text-primary",
    bus: "text-chart-3",
    store: "text-muted-foreground",
  }
  return (
    <div className={`flex items-start gap-3 rounded-xl border p-4 ${tones[tone]}`}>
      <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconTones[tone]}`} />
      <div>
        <p className="font-semibold leading-tight">{title}</p>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  )
}

function Arrow() {
  return (
    <div className="flex justify-center py-1" aria-hidden="true">
      <ArrowDown className="h-5 w-5 text-muted-foreground/50" />
    </div>
  )
}

export default function ArchitecturePage() {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wallet className="h-4 w-4" />
            </div>
            <span className="text-lg font-semibold tracking-tight text-foreground">PayFlow</span>
          </Link>
          <Link href="/" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft className="h-4 w-4" />
            Back to app
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <div className="max-w-2xl">
          <Badge variant="secondary" className="mb-3">
            System design
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground text-balance">
            Distributed P2P Payment System
          </h1>
          <p className="mt-2 text-muted-foreground leading-relaxed text-pretty">
            An event-driven microservice architecture for peer-to-peer payments. This v0 build implements the
            account, transaction, and ledger concepts end-to-end on Postgres; the diagram below shows the full
            target topology.
          </p>
        </div>

        {/* Diagram */}
        <Card className="mt-8 p-6 sm:p-8">
          <div className="mx-auto max-w-md">
            <Box icon={Monitor} title="React frontend" subtitle="Dashboard, transfers" tone="frontend" />
            <Arrow />
            <Box icon={ShieldCheck} title="API gateway" subtitle="Auth (JWT), rate limiting" tone="gateway" />
            <Arrow />
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {services.map((s) => (
              <Box key={s.name} icon={s.icon} title={s.name} subtitle={s.desc} tone="service" />
            ))}
          </div>

          <Arrow />
          <Box
            icon={Radio}
            title="Kafka event bus"
            subtitle="Event-driven, async messaging between services"
            tone="bus"
          />
          <Arrow />

          <div className="mx-auto grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
            <Box icon={Database} title="PostgreSQL" subtitle="Ledger store (ACID)" tone="store" />
            <Box icon={Zap} title="Redis" subtitle="Cache + idempotency" tone="store" />
          </div>
        </Card>

        {/* Concepts */}
        <h2 className="mt-12 text-xl font-semibold tracking-tight text-foreground">Core guarantees</h2>
        <Separator className="mt-3" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {concepts.map((c) => (
            <Card key={c.title} className="p-5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <c.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-3 font-semibold text-foreground">{c.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{c.body}</p>
            </Card>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start gap-3 rounded-xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium text-foreground">Try the live transfer flow</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Sign up two accounts and move money between them to see the ledger update.
            </p>
          </div>
          <Link href="/" className={buttonVariants()}>
            Open the app
          </Link>
        </div>
      </main>
    </div>
  )
}
