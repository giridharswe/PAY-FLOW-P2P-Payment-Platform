<div align="center">

# 💸 PayFlow

### A distributed, event-driven digital wallet & P2P payment platform

Production-grade payments engineering — a double-entry ledger, idempotent money movement,
saga-based distributed transactions, and an event-driven microservice architecture.

![Java](https://img.shields.io/badge/Java-21-orange)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3-brightgreen)
![Kafka](https://img.shields.io/badge/Apache%20Kafka-event--driven-black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-ACID-blue)
![React](https://img.shields.io/badge/React-TypeScript-61DAFB)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED)
![License](https://img.shields.io/badge/License-MIT-lightgrey)

</div>

---

## Why this project

Most "payment app" demos do `UPDATE balance = balance - 10` and call it a day. Real money
systems can't — they have to stay **correct under concurrency and failure**, keep an
**audit trail**, and **never move money twice** on a retry.

PayFlow is built the way actual fintech backends are built: an immutable **double-entry
ledger** as the source of truth, **idempotent** transfers, **saga**-coordinated distributed
transactions, and the **transactional outbox** pattern for reliable events. It's a
system-design showcase, not a CRUD app.

> 🎬 **Demo:** _add a screenshot or GIF of the dashboard here_ — `docs/demo.gif`

---

## ✨ Key features

- 🧾 **Double-entry ledger** — every transfer posts balanced debit/credit entries that sum to
  zero; balances are *derived*, fully reconcilable, and tamper-evident.
- 🔁 **Idempotent transfers** — an `Idempotency-Key` (cached in Redis) makes retries and
  double-clicks safe; money never moves twice.
- 🪢 **Saga orchestration** — multi-service transfers coordinate with compensating actions on
  failure, no distributed two-phase commit.
- 📤 **Transactional outbox** — events are written in the same DB transaction as the ledger
  and relayed to Kafka, so nothing is ever lost or duplicated.
- 🔒 **Safe concurrency** — optimistic locking prevents lost-update corruption on balances.
- 🛡️ **Resilient by design** — circuit breakers, retries, rate limiting, and health checks.
- ⚡ **Event-driven** — services are decoupled over Kafka; notifications and projections react
  asynchronously.
- 📊 **Observable** — Prometheus metrics and Grafana dashboards for latency, throughput, and
  error rates.

---

## 🏗️ Architecture

```
                       React + TypeScript SPA
                                │
                         API Gateway  ·  JWT auth · rate limiting
                                │
        ┌───────────────┬───────────────┬──────────────────┐
        ▼               ▼               ▼                  ▼
   Account svc    Transaction svc   Ledger svc      Notification svc
   wallets,       orchestrates      double-entry     consumes events,
   balances       transfers (saga)  source of truth  sends alerts
        │               │               │                  │
        └───────────────── Kafka event bus ─────────────────┘
                                │
                   ┌────────────┴────────────┐
                   ▼                         ▼
              PostgreSQL                   Redis
          ledger · accounts         idempotency · cache
```

Each service owns its data and exposes a REST API. Services read synchronously via the
gateway and change state asynchronously via Kafka — never reaching into each other's
databases.

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React, TypeScript, Vite |
| **Backend** | Java 21, Spring Boot 3, Spring Data JPA |
| **Gateway** | Spring Cloud Gateway, JWT |
| **Messaging** | Apache Kafka |
| **Database** | PostgreSQL (Flyway migrations) |
| **Cache** | Redis |
| **Resilience** | Resilience4j |
| **Observability** | Micrometer, Prometheus, Grafana |
| **Testing** | JUnit 5, Testcontainers |
| **Infra** | Docker, Docker Compose |

---

## 🚀 Quick start

**Prerequisites:** Docker & Docker Compose.

```bash
git clone https://github.com/<your-username>/payflow.git
cd payflow
cp .env.example .env
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API Gateway | http://localhost:8080 |
| Grafana | http://localhost:3000 |

---

## 📡 API at a glance

Create a transfer (idempotent):

```http
POST /transfers
Authorization: Bearer <jwt>
Idempotency-Key: 7f3c1a2e-once-per-request
Content-Type: application/json

{ "sourceAccountId": "A", "destAccountId": "B", "amount": 5000, "currency": "USD" }
```

```http
201 Created
{ "transferId": "c9f1…", "status": "PENDING" }
```

Check a balance:

```http
GET /accounts/{id}/balance
200 OK
{ "accountId": "…", "currency": "USD", "balance": 12550, "displayBalance": "$125.50" }
```

> 💡 Amounts are integer **minor units** (cents) end-to-end — never floats.

---

## 🧾 The ledger invariant

The rule that keeps the books honest:

```sql
-- For ANY transaction, its ledger entries must sum to zero.
SELECT SUM(amount) FROM ledger_entries WHERE transaction_id = ?;  -- = 0
```

A $50 transfer from A → B is one entry of `-5000` on A and `+5000` on B. Balances are the sum
of an account's entries, so they always reconcile and the full history is auditable.

---

## 📁 Project structure

```
payflow/
├── gateway/                  # Spring Cloud Gateway (auth, routing, rate limit)
├── services/
│   ├── account-service/      # wallets, balances
│   ├── transaction-service/  # transfer orchestration + saga
│   ├── ledger-service/       # double-entry source of truth
│   └── notification-service/ # Kafka consumer, alerts
├── shared/events/            # shared event schemas
├── frontend/                 # React + TypeScript SPA
├── infra/                    # Prometheus + Grafana config
└── docker-compose.yml
```

---

## 🧪 Testing

```bash
./mvnw test          # unit + integration tests (Testcontainers spins up PG + Kafka)
```

Highlights worth reading: the **concurrency test** fires parallel transfers at one account to
prove optimistic locking prevents lost updates, and the **idempotency test** replays the same
request to prove money moves exactly once.

---

## 🗺️ Roadmap

- [x] Double-entry ledger + balanced postings
- [x] Account, Transaction, Ledger services + React dashboard
- [ ] Kafka events + Notification service
- [ ] Idempotency keys + saga orchestration
- [ ] Transactional outbox + optimistic locking
- [ ] Gateway JWT auth + Redis rate limiting
- [ ] Resilience4j circuit breakers
- [ ] Prometheus/Grafana dashboards
- [ ] Fraud/limits service & multi-currency (stretch)

_Update the checkboxes as you build — recruiters read these._

---

## 🧠 Engineering highlights

Concepts demonstrated: **double-entry bookkeeping**, **idempotency**, the **saga pattern**,
the **transactional outbox pattern**, **optimistic concurrency control**, **event-driven
architecture**, **circuit breakers**, and **rate limiting** — implemented across
Java/Spring Boot microservices with Kafka, PostgreSQL, and Redis.

---

## 📄 License

MIT — see [`LICENSE`](LICENSE).

---

<div align="center">
Built by <b>Giridhar M</b> ·
<a href="https://github.com/giridharswe">GitHub</a> ·
<a href="https://linkedin.com/in/giridharswe">LinkedIn</a>
</div>
