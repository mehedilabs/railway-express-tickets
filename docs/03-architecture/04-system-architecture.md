# 04 — System Architecture: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | System Architecture |
| Project | Railway Ticket Booking System |
| Stage | 04 — Architecture |
| Status | **Confirmed stack** (ADR-0003, ADR-0004 Accepted); remaining decisions **Proposed** |
| Inputs | `AGENTS.md`, `docs/01`, `docs/02`, `docs/03`, official SSLCOMMERZ developer documentation |
| Audience | Product owner, engineering, security, operations |
| Last updated | 2026-12-04 |

> **Status note.** This document defines *how* the system is built. The confirmed stack is a **Next.js/TypeScript frontend**, **Better Auth** for authentication, an **Express 5/TypeScript API**, **JWT Bearer** verification in Express, and the **official MongoDB Node.js driver**. The admin dashboard and user management are implemented; the booking, inventory, payment, refund, and worker modules remain planned. Every selection is recorded as an ADR in `docs/adr/` and listed in §18.
>
> **Accepted decisions.** The TypeScript stack (ADR-0003), Better Auth + JWT authentication (ADR-0004), MongoDB as the primary datastore (ADR-0013), a 10-minute hold with no extension (ADR-0015), and manual refunds on hold-expiry conflict (ADR-0015). Everything else remains **Proposed**.
>
> Business policy values (fees, cut-offs, quotas) remain open from `docs/01`/`docs/03`. The architecture is deliberately **policy-agnostic**: those values are configuration, never code.

---

## 0. Architectural drivers

Derived from `docs/02` §2 and the invariants in `docs/03` §16. These drive every decision below.

| Driver | Source | Architectural consequence |
| --- | --- | --- |
| No double-sell per seat/segment | `INV-04` | Storage-level uniqueness on segment locks, not application-only checks |
| Multi-passenger bookings are atomic | `INV-05` | One multi-document transaction per booking attempt |
| Inventory decisions behave as serialised | `INV-12` | Partial unique index + deterministic insert order + bounded retry |
| Confirmation requires payment + occupancy + ticket | `INV-08` | Separate state machines with reconciliation |
| Idempotent money movement | `INV-09`, `INV-10` | Idempotency keys, dedupe, monotonic transitions |
| No captured money without ticket or tracked refund obligation | `INV-13` | Reconciliation cases with an owner and SLA |
| Every mutation auditable | `INV-14` | Append-only audit collection |
| Single authoritative clock | `INV-15` | NTP-synced time, server-side expiry |
| Type safety, no unapproved dependencies | `AGENTS.md` | TypeScript, minimal, justified stack |
| Staged delivery | `AGENTS.md` | Modular monolith, MVP-first |

---

## 1. Architecture style and justification

### 1.1 Chosen style: modular monolith

A **single deployable backend** organised into **strongly bounded modules**, each internally layered (domain → application → infrastructure → interface). Plus a **separate frontend application**.

```mermaid
flowchart TB
  subgraph Deployable["Single Backend Deployable"]
    direction TB
    IAM[Identity & Access]
    CAT[Catalogue]
    INV[Inventory]
    BKG[Booking]
    PAY[Payment]
    TKT[Ticketing]
    RFD[Refund]
    SUP[Support]
    ADM[Administration]
    NTF[Notification]
    AUD[Audit]
  end
  BKG --> INV
  BKG --> PAY
  BKG --> TKT
  RFD --> PAY
  RFD --> INV
  ADM --> CAT
  ADM --> INV
  SUP --> BKG
  NTF -.-> BKG
  AUD -.-> BKG
```

### 1.2 Justification

| Reason | Explanation |
| --- | --- |
| **Transactional correctness** | Inventory, booking, and payment must commit together. A single database and process boundary makes this straightforward; distributed transactions across services would be a liability. |
| **Team size** | One small team. Microservices multiply operational cost without delivering independent scaling value at this stage. |
| **Staged delivery** | `AGENTS.md` forbids premature scope. A monolith can be sliced later along module seams if scale demands it. |
| **Debuggability** | One request path, one trace, one transaction. |
| **Clear seams** | Modules communicate through explicit interfaces and domain events, so extraction remains possible. |

### 1.3 Explicitly rejected alternatives

| Alternative | Why rejected now |
| --- | --- |
| Microservices | Distributed transactions for seat inventory are hard; operational overhead unjustified for a small team. |
| Serverless-first | Cold starts and connection limits hurt transactional booking; local development and long-running jobs are awkward. |
| Event-sourced core | Powerful but heavy; the domain does not yet justify the complexity. |
| Single Next.js full-stack app | Blurs frontend/backend responsibilities, couples deployment, and makes RBAC and transaction boundaries harder to enforce. |

**Reversibility:** module boundaries are the extraction seams. If a module later needs independent scaling, it can be split without redesigning the domain.

---

## 2. System context

```mermaid
flowchart LR
  P([Passenger]) --> WEB[Web Application]
  S([Support Agent]) --> WEB
  A([Operations Admin]) --> WEB
  F([Finance]) --> WEB

  WEB --> API[Booking API]
  API --> DB[(MongoDB Replica Set)]
  API --> GW[[SSLCOMMERZ Sandbox]]
  API --> MAIL[[Transactional Email]]
  API --> STORE[(Object Storage)]
  WK[Worker / Scheduler] --> DB
  WK --> MAIL
  API -. enqueue .-> DB
```

**Trust boundaries**

- Browser ↔ Next.js/Better Auth: untrusted input; authentication and session cookie are handled by Better Auth.
- Browser ↔ Express API: untrusted input; every authenticated request carries a JWT that Express verifies independently.
- API ↔ SSLCOMMERZ: server-to-server, sandbox only.
- SSLCOMMERZ IPN → API: untrusted payload, must be validated server-side.

---

## 3. Container view

```mermaid
flowchart TB
  subgraph Client
    B[Browser]
  end
  subgraph Edge
    LB[Reverse Proxy / TLS 1.2+]
  end
  subgraph App["Application Tier (stateless)"]
    FE[Next.js Frontend + Better Auth]
    API[Express API]
    WK[Worker]
  end
  subgraph Data
    MDB[(MongoDB 7+ Replica Set)]
    OBJ[(Object Storage)]
  end
  subgraph External
    GW[SSLCOMMERZ Sandbox]
    MAIL[Email Provider]
  end

  B --> LB
  LB --> FE
  LB --> API
  FE -->|REST JSON| API
  API --> MDB
  API --> OBJ
  API -->|init / validate / refund| GW
  GW -->|IPN POST| API
  API --> MAIL
  WK --> MDB
  WK --> MAIL
```

| Container | Responsibility |
| --- | --- |
| **Frontend** | Presentation, client-side validation, Better Auth endpoints, obtaining the JWT, and session-aware routing. No business rules. |
| **API** | All domain logic, JWT verification, role authorization, transactions, payment orchestration. |
| **Worker** | Hold expiry, notifications, reconciliation, refund polling. Shares the domain codebase. |
| **MongoDB replica set** | System of record: catalogue, inventory, bookings, payments, audit. |
| **Object Storage** | Ticket artefacts (if PDF delivery is approved). |

**Why a replica set is mandatory:** booking confirmation writes segment locks, the booking, tickets, and an outbox event in one transaction. MongoDB multi-document transactions require a replica set (or sharded cluster); a standalone server is not sufficient in any environment.

---

## 4. Frontend responsibilities

**Owns**

- Rendering search, results, seat selection, passenger forms, checkout, booking management, admin and support consoles.
- Hosting the Better Auth endpoints and obtaining a short-lived JWT for API calls. Better Auth owns credentials and session storage.
- Client-side form validation for *usability only* — never as the sole gate.
- Accessibility (`NFR-501`, `NFR-502`) and clear error presentation (`NFR-503`).
- Session-aware navigation and route protection (UX only; the Express API enforces authorization).
- Displaying day offsets and station-local times (`NFR-504`).

**Must not own**

- Price computation, availability decisions, seat allocation, role authorization, payment confirmation.
- User administration, role updates, or any other sensitive operation that belongs in Express.
- Any secret or gateway credential.

**Rendering choice:** server-side rendering for public search pages (SEO, first paint); client rendering for authenticated flows. **No business logic in frontend server components** — they call the API like any client.

---

## 5. Backend responsibilities

| Module | Responsibility | Key invariants |
| --- | --- | --- |
| **Identity & Access** | JWT verification, role authorization, user administration (owned by Better Auth where applicable) | `R-01`, `NFR-303` |
| **Catalogue** | Stations, trains, routes, schedules, coach composition | `BR-2.x`, `BR-5.x` |
| **Inventory** | Runs, segment locks, holds, availability | `INV-04`, `INV-06`, `INV-12` |
| **Booking** | Booking aggregate, passengers, lifecycle | `INV-05`, `INV-07`, `INV-08` |
| **Payment** | Intents, gateway adapter, validation, reconciliation | `INV-09`, `INV-10`, `INV-13` |
| **Ticketing** | Ticket generation, reference, artefact | `INV-08` |
| **Refund** | Refund lifecycle, fee application, manual queue | `INV-11` |
| **Support** | Booking lookup, audited corrective actions | `R-02`, `FR-1104` |
| **Administration** | Catalogue and sales operations | `FR-1009` |
| **Notification** | Email/SMS dispatch, retries | `FR-1303` |
| **Audit** | Append-only mutation log | `INV-14` |

**Module rules**

1. A module exposes an application service interface; other modules never reach into its collections.
2. Cross-module side effects use **domain events via a transactional outbox** (ADR-0009), not direct calls that could break atomicity.
3. Shared kernel is minimal: money, time, identifiers, result types.
4. Only the Inventory module writes segment locks. Only the Booking module writes bookings. Cross-module writes happen inside one transaction through the owning module's service.

---

## 6. Technology comparison and recommendation

### 6.1 Evaluation criteria

Type safety · ecosystem maturity · transactional fit · operational simplicity · team familiarity · hiring pool · long-term maintainability.

### 6.2 Language and runtime

| Option | Strengths | Weaknesses | Fit |
| --- | --- | --- | --- |
| **TypeScript / Node.js** | One language end-to-end; huge ecosystem; strong typing; fast iteration | CPU-bound work weaker; async discipline required | **Recommended** |
| Python / FastAPI | Excellent DX; strong data tooling | Weaker end-to-end type safety; separate frontend language | Good |
| Java / Spring Boot | Mature transactions, battle-tested | Heavier, slower iteration, more ceremony | Good for large teams |
| Go | Fast, simple deployment | Weaker domain ergonomics; more boilerplate | Niche fit |
| C# / .NET | Strong typing, good tooling | Smaller pool in this context | Good |

### 6.3 Framework choices

| Layer | Recommended | Alternatives | Trade-off |
| --- | --- | --- | --- |
| Frontend | **Next.js (React, TypeScript)** | Vite SPA | SSR helps search SEO; SPA is simpler but weaker first paint |
| Backend | **Express 5 (TypeScript)** | NestJS; Fastify + custom modules | Existing codebase and small operational footprint; module boundaries enforced by the `route`/`controller`/`service`/`model` convention. NestJS adds framework structure but no current requirement |
| Data access | **Official MongoDB Node.js driver** | Mongoose, Prisma | The driver exposes transactions and index semantics directly; no ORM hides the critical path |
| Validation | **Zod** (shared schemas) + MongoDB `$jsonSchema` | class-validator | Zod at the boundary; `$jsonSchema` at rest |
| Testing | **Vitest + Supertest + Testcontainers** | Jest | Fast, real MongoDB replica set in tests |
| Jobs | **`jobs` collection** (atomic lease) | Redis + BullMQ, Agenda | No extra infrastructure for MVP; Redis added only if throughput demands |
| Observability | **OpenTelemetry + structured logs** | Vendor SDKs | Portable, no lock-in |

### 6.4 Why not a heavier stack

`AGENTS.md` forbids unapproved dependencies and unnecessary abstraction. Every item above is justified by a requirement; nothing is included "for later". In particular, **no ORM**: the inventory path depends on explicit transactions, conditional updates, and partial unique indexes, and an ORM would obscure exactly those semantics.

---

## 7. MongoDB decision and how correctness is preserved

### 7.1 Accepted decision

**MongoDB 7+** is the system of record (ADR-0013). The choice was made by the product owner on the basis of prior team experience.

This section records the engineering consequence honestly: MongoDB does **not** provide the range-exclusion constraint that PostgreSQL would have given us, so the anti-double-sell guarantee must be rebuilt explicitly.

### 7.2 What MongoDB provides

| Capability | Relevance |
| --- | --- |
| Multi-document ACID transactions (replica set) | Booking confirmation writes locks, booking, tickets, outbox atomically |
| Partial unique indexes | The primitive that prevents duplicate seat-segment allocation |
| Atomic single-document updates | Hold and payment state transitions |
| `$jsonSchema` validators | Structural integrity at rest |
| Change streams | Optional notification fan-out |
| Sharding | Future horizontal scale (not used now) |

### 7.3 What it does not provide

| Missing | Consequence |
| --- | --- |
| Exclusion constraints / range overlap | Must enumerate segments and use a unique key per segment |
| Foreign keys | Referential integrity is application-enforced and tested |
| Joins | Read models must be designed deliberately |
| Native schema | Drift risk; mitigated by validators and Zod |

### 7.4 How `INV-04` is guaranteed

One document per **(run, seat, segment)** with a **partial unique index** on `(runId, seatId, segmentIndex)` where `state ∈ {HELD, CONFIRMED}`.

- A journey `[i, j)` enumerates segments `i … j-1`.
- Every insert of a duplicate segment key fails with error `11000`.
- All inserts happen in **one transaction**, so any duplicate aborts the whole party.
- The winner is the first committed transaction. The loser receives a conflict.

This is a **storage-level** guarantee, not a read-then-write check. It reproduces the essential property of the rejected exclusion constraint. The full protocol is in ADR-0014 and `docs/05` §11.

### 7.5 Trade-offs accepted

| Trade-off | Impact |
| --- | --- |
| More documents | `passengers × segments` locks per booking |
| Replica set required everywhere | Local development must run a replica set, not standalone `mongod` |
| No joins | Availability and reporting use purpose-built indexes and projections |
| Referential integrity in code | Composite-key equivalents must be validated and tested |
| Segment enumeration | Stop counts are small; enumeration is bounded and simple |

---

## 8. Data architecture overview (conceptual — no schema)

| Aggregate | Consistency boundary | Notes |
| --- | --- | --- |
| **Run** | Own document | Materialised from schedule; owns coach composition |
| **Seat lock** | Shared inventory boundary | Holds and confirmed occupancy compete for the same seat/segment |
| **Booking** | Own document | Passengers embedded; journey and status; references run and seats |
| **Payment intent** | Own document | One per booking attempt; unique gateway transaction id |
| **Refund** | Own document | One per cancellation or conflict; references payment |
| **Ticket** | Derived from booking | Idempotent generation |

**Rules**

- Booking references run and seat **by identity**, never by embedding mutable catalogue data.
- Historical bookings preserve a **snapshot** of price, journey, and passenger details at confirmation.
- Money is stored as **integer minor units** (`amountMinor`, int64) plus an ISO currency code. No floating point, no Decimal128 arithmetic ambiguity.
- All timestamps stored in UTC; station-local display computed from station timezone.
- Bounded data is embedded (passengers in a booking, stops in a schedule, coaches in a run). Unbounded or independently queried data is referenced (bookings, payments, audit).

---

## 9. Authentication and authorization

### 9.1 Authentication: Better Auth and JWT

| Aspect | Decision |
| --- | --- |
| Identity provider | **Better Auth**, mounted in the Next.js application at `/api/auth/*` |
| Credentials and sessions | Owned by Better Auth; stored in its MongoDB collections (`user`, `session`, `account`, `verification`) |
| Token | Short-lived JWT issued by the Better Auth JWT plugin, signed with an asymmetric key pair (default **EdDSA/Ed25519**) |
| Public keys | Better Auth JWKS endpoint at `/api/auth/jwks`; keys cached by Express |
| Transmission | `Authorization: Bearer <token>` from the frontend to Express |
| Verification | Express verifies signature, `iss`, `aud`, `exp` and `nbf` independently; no shared secret and no per-request call to Better Auth |
| Token lifetime | 15 minutes by default; configurable in the JWT plugin |
| Revocation | Better Auth revokes the session immediately; an already-issued token remains valid only until it expires |
| CSRF | Express is Bearer-only and does not accept the session cookie, so cookie CSRF does not apply to its endpoints. Better Auth handles its own same-origin cookie protections |
| Rate limiting | Better Auth endpoints and the Express API authenticate/limit independently; payment initiation is limited at the API |
| Admin MFA | TOTP remains a proposed enhancement (approval required) |

**Why Better Auth + JWT:** authentication is implemented once in a maintained library, Express verifies tokens without session storage or a network hop, and asymmetric keys avoid sharing a signing secret. The trade-off is that revocation is bounded by the short token lifetime rather than being immediate for every outstanding token. The full decision and rejected alternatives are in **ADR-0004**.

> **Implementation status.** The admin dashboard and user management are implemented. Better Auth is configured in `web/src/lib/auth.ts`; Express verification and the admin user endpoints live in `api/src/`. Booking, payment, refund, and worker modules remain planned.

### 9.2 Authorization

- **RBAC** for coarse capabilities (role → permission), enforced by Express middleware after JWT verification.
- **Ownership checks** in the application layer for passenger resources (`R-01`).
- **Deny by default** (`NFR-303`).
- **Separation of duties** where approved (`R-03`).
- The implemented roles are `PASSENGER`, `OPERATOR`, and `ADMIN`; the broader role matrix in `docs/02` is proposed.
- Every privileged action emits an audit record (`INV-14`).

```mermaid
flowchart LR
  REQ[Request] --> AUTHN{Valid JWT?}
  AUTHN -- no --> R401[401]
  AUTHN -- yes --> RBAC{Role has permission?}
  RBAC -- no --> R403[403]
  RBAC -- yes --> OWN{Owns resource or privileged?}
  OWN -- no --> R403
  OWN -- yes --> EXEC[Execute use case]
  EXEC --> AUDIT[Audit record]
```

> Recorded as **ADR-0004**.

---

## 10. Payment integration architecture (SSLCOMMERZ)

### 10.1 Approved decision

- Gateway: **SSLCOMMERZ only**.
- Mode: **Sandbox/test only**. No live credentials, no real money.
- No Stripe or other provider.
- Integration must remain **modular** for future replacement.
- Refunds caused by payment/confirmation conflict are **manual** in this iteration.

### 10.2 Ports and adapters

```
PaymentGateway (port)
  ├── initiate(intent) → gateway page URL
  ├── validate(valId) → validated transaction
  ├── refund(refundRequest) → refund reference
  └── queryRefund(refundRef) → status
```

The SSLCOMMERZ adapter is the only component that knows gateway specifics. Domain code depends on the port.

### 10.3 Official endpoints (sandbox)

| Purpose | Method | Endpoint |
| --- | --- | --- |
| Create session | POST | `https://sandbox.sslcommerz.com/gwprocess/v4/api.php` |
| Validate transaction | GET | `https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php` |
| Refund / query refund / query transaction | GET | `https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php` |

All calls are **server-to-server**. Credentials never reach the browser.

### 10.4 Payment flow

```mermaid
sequenceDiagram
  autonumber
  actor U as Passenger
  participant FE as Frontend
  participant API as Payment Module
  participant DB as MongoDB
  participant GW as SSLCOMMERZ Sandbox

  U->>FE: Confirm and pay
  FE->>API: POST /bookings/{id}/payment (Idempotency-Key)
  API->>DB: Create payment intent (tranId unique, amount snapshot)
  API->>GW: POST gwprocess/v4/api.php
  GW-->>API: status SUCCESS + GatewayPageURL
  API->>DB: Store sessionkey, mark PENDING
  API-->>FE: GatewayPageURL
  FE->>U: Redirect to gateway
  U->>GW: Complete payment
  GW-->>API: IPN POST (tran_id, val_id, amount, status)
  API->>GW: GET validationserverAPI?val_id=...
  GW-->>API: status VALID/VALIDATED + amount + currency
  API->>DB: Verify tranId, amount, currency; mark VALIDATED
  alt seat still free (hold valid or expired)
    API->>DB: Confirm booking + issue tickets (one transaction)
    GW-->>U: Redirect to success_url
    FE->>API: GET /bookings/{reference}
    API-->>FE: CONFIRMED + tickets
  else hold expired and seat reassigned
    API->>DB: Booking PAYMENT_CONFLICT + reconciliation case + manual refund obligation
    GW-->>U: Redirect to success_url (pending review)
    FE->>API: GET /bookings/{reference}
    API-->>FE: PAYMENT_CONFLICT + refund pending
  end
```

### 10.5 Callbacks and IPN

| Endpoint | Trust | Behaviour |
| --- | --- | --- |
| `success_url` | **Untrusted** (browser) | UX only. Never confirms a booking. |
| `fail_url` | **Untrusted** | UX only. |
| `cancel_url` | **Untrusted** | UX only. |
| `ipn_url` | **Untrusted payload, trusted channel** | Server-to-server. Must be validated before any state change. |

**Validation rules (all mandatory):**

1. `tran_id` exists and matches a payment intent.
2. `val_id` validated via the Validation API.
3. Returned `status` is `VALID` or `VALIDATED`.
4. Returned `amount` **equals** the stored intent amount.
5. Returned `currency` **equals** the stored currency (BDT).
6. The intent is not already terminal.
7. `risk_level` is handled per policy (§10.7).

### 10.6 Idempotency and duplicate prevention

| Mechanism | Guarantee |
| --- | --- |
| Unique `tranId` per booking attempt | One gateway session per attempt |
| Payment intent state machine | Monotonic transitions only |
| Conditional update on confirmation | Only one caller confirms |
| Ticket generation idempotent | No duplicate tickets |
| IPN dedupe on `valId`/`tranId` + state | Repeated IPN is a no-op |
| Validation API returns `VALIDATED` on repeat | Treated as success, not error |

> Recorded as **ADR-0005** and **ADR-0007**.

### 10.7 Risk and failure handling

| Situation | Behaviour |
| --- | --- |
| `status = FAILED / UNATTEMPTED / EXPIRED` | Mark payment failed; release hold; booking `FAILED` |
| `status = CANCELLED` | Mark cancelled; release hold |
| Validation `INVALID_TRANSACTION` | Reject; alert; do not confirm |
| Amount or currency mismatch | Reject; alert; do not confirm; investigate |
| `risk_level = 1` | **Decision required**: hold for manual review or decline |
| IPN never arrives | Reconciliation job queries by `tran_id`/`sessionkey` |
| Payment validated, hold valid, seat free | Confirm atomically |
| **Payment validated, hold expired, seat still free** | Claim the seat by inserting `CONFIRMED` locks; confirm normally |
| **Payment validated, hold expired, seat reassigned** | Booking `PAYMENT_CONFLICT`; reconciliation case `HOLD_EXPIRED_SEAT_REASSIGNED`; **manual refund obligation**; no ticket; no auto-refund |

### 10.8 Refunds

- Refund API requires `bank_tran_id`, a unique `refund_trans_id`, amount, and remarks.
- Refund status polled via `refund_ref_id` (`refunded`, `processing`, `cancelled`).
- Refund is idempotent: `refund_trans_id` unique per refund.
- Refund is never marked complete without gateway confirmation.
- **Conflict refunds are manual.** Support reviews the reconciliation case and triggers the refund; the system records actor, amount, provider reference, and completion time.

### 10.9 Sandbox guardrails

- Configuration refuses non-sandbox base URLs (`PAYMENT_MODE=sandbox` enforced at startup).
- Startup fails if a live store credential pattern is detected.
- No real card data is ever entered into our application; the hosted page handles it.
- Official sandbox test cards are used only in manual testing.

### 10.10 Known gateway constraints

| Constraint | Impact |
| --- | --- |
| `total_amount` must be 10.00–500000.00 BDT | Booking totals outside range must be rejected before initiation |
| `tran_id` ≤ 30 chars | Reference format must be compact |
| Callback URLs ≤ 255 chars | Keep URLs short; avoid deep query strings |
| TLS 1.2+ required | Enforced at the edge |
| `store_passwd` sent in requests | Must be treated as a secret; never logged |
| IPN must be publicly reachable | Requires a stable public URL in staging/production |

---

## 11. External service integrations

| Integration | Purpose | Failure behaviour |
| --- | --- | --- |
| SSLCOMMERZ Sandbox | Payments, validation, refunds | Fail closed: no confirmation without validation |
| Transactional email | Confirmation, cancellation, refund notices | Retried via outbox; never blocks booking (`FR-1303`) |
| SMS (optional) | OTP / alerts | Optional; not on the critical path |
| Object storage | Ticket artefacts | Degrade to on-screen ticket |
| NTP | Authoritative time | Drift alert; reject if beyond threshold |
| Secrets manager | Credentials | Startup fails if unavailable |

---

## 12. Booking and seat allocation architecture

### 12.1 Model

Each run has `n` stops and `n-1` segments. A journey is a contiguous segment range `[i, j)`. Inventory is represented as **one lock document per (run, seat, segment)**.

| Journey | Segments | Locks created per seat |
| --- | --- | --- |
| A→B (stops 0→1) | `0` | 1 |
| B→D (stops 1→3) | `1, 2` | 2 |
| A→D (stops 0→3) | `0, 1, 2` | 3 |

### 12.2 Concurrency strategy

**Primary guarantee: partial unique index.**

```js
db.seatLocks.createIndex(
  { runId: 1, seatId: 1, segmentIndex: 1 },
  {
    unique: true,
    partialFilterExpression: { state: { $in: ["HELD", "CONFIRMED"] } }
  }
)
```

**Allocation protocol:**

1. Start a session and a multi-document transaction.
2. For every passenger and every segment in `[i, j)`, insert a `HELD` lock with `expiresAt`.
3. If any insert fails with duplicate key `11000`, abort the entire transaction.
4. Commit with `writeConcern: majority`.

**Secondary: transaction discipline.**

- One transaction per booking attempt.
- Insert locks in deterministic `(seatId, segmentIndex)` ascending order to reduce contention and avoid inconsistent ordering.
- Short transactions; no external calls inside them.
- Bounded retry on transient transaction errors (`TransientTransactionError`, `UnknownTransactionCommitResult`).
- Never retry a duplicate-key conflict — it is a real loss, not a transient failure.

### 12.3 Holds

| Aspect | Design |
| --- | --- |
| Creation | Insert `HELD` locks with `expiresAt = now + 10 minutes` |
| Availability | `state = CONFIRMED`, or `state = HELD AND expiresAt > now` |
| Expiry | Sweeper marks expired locks `EXPIRED`; conflict handler may reclaim an expired lock and retry once |
| Consumption | `HELD → CONFIRMED` in the same transaction as booking confirmation |
| Release | `HELD → RELEASED` on failure/cancel |
| Extension | **None.** Payment initiation does not extend the hold (ADR-0015) |

**Nuance:** the partial unique index cannot reference `now()`, so an expired-but-unswept lock still blocks. The sweeper bounds that window, and the conflict handler reclaims a lock whose `expiresAt <= now` before failing. This is documented in ADR-0014/ADR-0015.

### 12.4 Booking sequence

```mermaid
sequenceDiagram
  autonumber
  actor U as Passenger
  participant FE as Frontend
  participant API as Booking Module
  participant INV as Inventory
  participant DB as MongoDB

  U->>FE: Select seats and continue
  FE->>API: POST /holds (Idempotency-Key)
  API->>INV: Reserve(seats, segment range)
  INV->>DB: startSession + startTransaction
  INV->>DB: insertMany HELD locks (all seats × segments)
  alt any duplicate key 11000
    DB-->>INV: duplicate key
    INV->>DB: abortTransaction
    INV-->>API: Conflict(seatIds)
    API-->>FE: 409 SEAT_UNAVAILABLE
  else all free
    DB-->>INV: commitTransaction (majority)
    INV-->>API: Hold(expiresAt)
    API-->>FE: Hold created
  end
```

### 12.5 Allocation rules

- All-or-nothing across the party (`INV-05`).
- Deterministic seat/segment ordering.
- No partial confirmation, ever.
- Seat preference is a preference, not a guarantee (`D-17`).
- Confirmation first tries to convert this hold's `HELD` locks to `CONFIRMED`. If the hold expired and the locks were swept, it **inserts new `CONFIRMED` locks** for the journey. The partial unique index decides whether the seat is still free; a duplicate key means the seat was reassigned and the booking enters `PAYMENT_CONFLICT`.

### 12.6 Payment after hold expiry

This is the accepted failure path (ADR-0015):

1. Payment validates server-side **after** the hold expired.
2. The system attempts to claim the seat: convert any surviving `HELD` locks to `CONFIRMED`, otherwise insert new `CONFIRMED` locks.
3. If the seat is free, confirmation proceeds normally.
4. If the insert collides with another active lock, the seat was reassigned. No ticket is issued. The booking becomes `PAYMENT_CONFLICT`.
5. A `reconciliationCases` document is created with reason `HOLD_EXPIRED_SEAT_REASSIGNED`.
6. A `refunds` document is created in `REQUESTED` state, marked `manual`, with no gateway call.
7. Support is notified and owns the case until the refund completes.
8. The passenger is notified that the seat could not be confirmed and a refund is being processed.

> Recorded as **ADR-0014** and **ADR-0015**.

---

## 13. Error handling and logging strategy

### 13.1 Error taxonomy

| Class | Examples | HTTP | Client behaviour |
| --- | --- | --- | --- |
| Validation | Missing field, invalid date | 400 | Fix input |
| Authentication | Missing, invalid, or expired token | 401 | Sign in or refresh the token |
| Authorization | Wrong role/owner | 403 | No retry |
| Not found | Unknown booking | 404 | No retry |
| Conflict | Seat taken, duplicate | 409 | Re-select |
| Business rule | Cut-off passed | 422 | Explain, no retry |
| Rate limited | Too many attempts | 429 | Backoff |
| Dependency failure | Gateway unavailable | 502/503 | Retry with backoff |
| Unexpected | Bug | 500 | Alert; no detail leak |

MongoDB duplicate-key error `11000` on `seatLocks` maps to `409 SEAT_UNAVAILABLE` with the affected seats. Transient transaction errors are retried within the bounded policy and never surfaced as `500`.

### 13.2 Response contract

RFC 9457 Problem Details: `type`, `title`, `status`, `detail`, `instance`, plus a stable machine-readable `code` and optional field errors. No stack traces, no internal identifiers, no PII.

### 13.3 Retry policy

- Only idempotent operations are retried automatically.
- Exponential backoff with jitter; bounded attempts.
- Payment operations retried only with the same idempotency key.
- Duplicate-key conflicts are **not** retried; they are business conflicts.

### 13.4 Logging

| Concern | Rule |
| --- | --- |
| Format | Structured JSON |
| Correlation | Request ID + trace ID on every line |
| PII | Redacted (names, emails, phone, card fragments) |
| Secrets | Never logged (`store_passwd`, session tokens) |
| Levels | ERROR/WARN/INFO/DEBUG; DEBUG off in production |
| Audit | **Separate** append-only store, not application logs |

### 13.5 Audit versus logs

| | Logs | Audit |
| --- | --- | --- |
| Purpose | Diagnose | Prove |
| Mutability | Rotated | Immutable |
| Content | Technical events | Actor, action, subject, before/after, time |
| Retention | Short | Per policy (`Q-14`) |

### 13.6 Alerting

- Payment validation failures and amount mismatches.
- Reconciliation divergence (`INV-08`, `INV-13`).
- Duplicate-key conflicts above threshold (indicates contention or a bug).
- Hold sweeper lag.
- Reconciliation cases older than the refund SLA.
- Gateway error rate and latency.
- Refund stuck in `processing` beyond SLA.

> Recorded as **ADR-0010**.

---

## 14. Scalability and performance

| Concern | Strategy |
| --- | --- |
| API scale | Stateless; horizontal behind load balancer |
| Sessions | Database-backed; no sticky sessions |
| DB connections | Driver pooling sized per instance; monitor connection count |
| Read load | Secondary reads for search/reporting with explicit read preference |
| Availability queries | Indexed by `(runId, seatId, segmentIndex)`; no cache by default |
| Catalogue | Cacheable with explicit invalidation |
| Hot runs | Short transactions; deterministic insert order; shed load under contention |
| Long work | Offloaded to worker (notifications, reconciliation, refunds) |
| Reporting | Read model / aggregation pipelines on a secondary |
| Large collections | TTL/archival for locks of completed runs; time-based archival for audit |
| Abuse | Rate limiting per principal/IP; hold caps |
| Peak sales | Load shedding with `503` + `Retry-After`; protect the primary |

**Explicit non-goal:** premature sharding. Replica-set reads and archival cover the expected scale; sharding is revisited only if `Q-18` demands it.

---

## 15. Development and production environments

### 15.1 Environment matrix

| Environment | Purpose | Database | Payment | Data |
| --- | --- | --- | --- | --- |
| **Local** | Development | Docker MongoDB single-node replica set | SSLCOMMERZ sandbox | Seeded |
| **CI** | Automated tests | Ephemeral MongoDB replica set (Testcontainers) | Mocked adapter | Fixtures |
| **Staging** | Pre-release verification | Managed MongoDB replica set | SSLCOMMERZ sandbox | Anonymised/seed |
| **Production** | Live service | Managed MongoDB replica set + backups | **SSLCOMMERZ sandbox only** (per approved decision) | Real |

> Production currently runs in sandbox payment mode by explicit decision. Moving to live payments is a future, separately approved change requiring new credentials, IP registration, and security review.

### 15.2 Configuration

- All configuration via environment variables, validated at startup; fail fast.
- Secrets from a managed secret store; never in source or images.
- Policy values (hold TTL, cut-offs, fees) are configuration, not code.
- Feature flags gate unfinished capabilities.

### 15.3 Delivery pipeline

```
lint → typecheck → unit → integration (real MongoDB replica set) → build
     → container scan → deploy staging → smoke/E2E → manual approval → production
```

- **Forward-only index/validator scripts**, reviewed, applied before deploy.
- Rolling or blue/green deploy; health checks gate traffic.
- Rollback via previous image + backward-compatible index changes.

### 15.4 Backup and recovery

- Automated backups consistent with the replica set.
- Restore drills on a schedule.
- RPO/RTO targets pending `Q-18`.
- Audit collection backed up separately.

> Recorded as **ADR-0012**.

---

## 16. Security architecture summary

| Threat | Control |
| --- | --- |
| Credential theft | Better Auth password hashing, rate limiting, session revocation, optional MFA |
| Session hijack | Better Auth `HttpOnly`/`Secure`/`SameSite` session cookie; short-lived JWT; HTTPS only |
| Token theft or replay | Short JWT lifetime, signature and issuer/audience verification, no token logging or URL exposure |
| CSRF | Better Auth same-origin cookie protections; Express accepts Bearer tokens only, not cookies |
| Injection | Parameterised query objects, schema validation, no string-built filters |
| IDOR | Ownership checks, unguessable references |
| Payment tampering | Server-side validation, amount/currency comparison |
| Replay | Idempotency keys, IPN dedupe |
| Card data exposure | Hosted gateway page; no card data stored |
| Secret leakage | Secret manager, log redaction |
| Abuse/scalping | Rate limits, hold caps, duplicate detection |
| Insider misuse | RBAC, separation of duties, immutable audit |

---

## 17. Risks and mitigations (architecture-level)

| Risk | Mitigation |
| --- | --- |
| No storage-level range constraint | Segment locks + partial unique index (ADR-0014) |
| Partial lock set after a crash | Multi-document transaction; sweeper; reconciliation |
| Gateway callback loss | Reconciliation job + transaction query API |
| Sandbox/live confusion | Startup guard; explicit `PAYMENT_MODE` |
| Monolith becoming tangled | Enforced module boundaries + dependency rules |
| Referential integrity drift | Application validation, composite-key checks, integrity job |
| Paid-but-unseated passenger | `PAYMENT_CONFLICT` + reconciliation case + manual refund + SLA |
| Policy hard-coding | Configuration + startup validation |
| Single primary bottleneck | Read preference, pooling, archival, sharding path |

---

## 18. Decisions requiring your approval

| # | Decision | Recommendation | Status | Impact if changed |
| --- | --- | --- | --- | --- |
| 1 | Architecture style | Modular monolith | Proposed | Major redesign |
| 2 | Primary database | **MongoDB 7+ replica set** | **Accepted** | Major redesign |
| 3 | Language/stack | TypeScript (Next.js + Express) | **Accepted** (ADR-0003) | Major |
| 4 | Data access | Official MongoDB driver, no ORM | Proposed | Moderate |
| 5 | Authentication | Better Auth + JWT Bearer verification | **Accepted** (ADR-0004) | Moderate |
| 6 | Payment gateway | SSLCOMMERZ sandbox | Proposed | Moderate (adapter isolates) |
| 7 | Inventory guarantee | Segment locks + partial unique index | Proposed | Moderate |
| 8 | Holds | 10-minute TTL, no extension | **Accepted** | Moderate |
| 9 | Conflict refund | Manual queue, no auto-refund | **Accepted** | Moderate |
| 10 | Job runner | `jobs` collection with lease | Proposed | Low |
| 11 | API style | REST + Problem Details | Proposed | Moderate |
| 12 | Event reliability | Transactional outbox | Proposed | Low |
| 13 | Email provider | To be selected | Open | Low |
| 14 | Admin MFA | TOTP | Proposed | Low |
| 15 | `risk_level=1` policy | Manual review hold | Open | Low |
| 16 | Hosting target | To be selected | Open | Moderate |
| 17 | Ticket artefact | On-screen + email; PDF optional | Proposed | Low |

> **Implemented now:** the admin dashboard and Admin User Management (list, search, role update, self-role block, last-admin guard) run in Express behind JWT verification. Next.js no longer exposes sensitive admin user APIs.

---

## 19. ADR index

| ADR | Title | Status |
| --- | --- | --- |
| [ADR-0001](../adr/ADR-0001-modular-monolith.md) | Modular monolith architecture | Proposed |
| [ADR-0002](../adr/ADR-0002-postgresql-primary-datastore.md) | PostgreSQL as primary datastore | **Superseded** |
| [ADR-0003](../adr/ADR-0003-typescript-stack.md) | TypeScript stack (Next.js + Express) | **Accepted** |
| [ADR-0004](../adr/ADR-0004-better-auth-jwt.md) | Authentication with Better Auth and JWT | **Accepted** |
| [ADR-0005](../adr/ADR-0005-sslcommerz-sandbox-payments.md) | SSLCOMMERZ sandbox payment gateway | Proposed |
| [ADR-0006](../adr/ADR-0006-segment-seat-inventory.md) | Segment-based seat inventory | **Superseded** |
| [ADR-0007](../adr/ADR-0007-idempotency-strategy.md) | Idempotency and duplicate prevention | Proposed |
| [ADR-0008](../adr/ADR-0008-hold-expiry-jobs.md) | Hold expiry and scheduled jobs | Proposed |
| [ADR-0009](../adr/ADR-0009-transactional-outbox.md) | Transactional outbox for events | Proposed |
| [ADR-0010](../adr/ADR-0010-observability-error-handling.md) | Observability and error handling | Proposed |
| [ADR-0011](../adr/ADR-0011-rest-api-problem-details.md) | REST API with Problem Details | Proposed |
| [ADR-0012](../adr/ADR-0012-environments-secrets.md) | Environments, configuration, and secrets | Proposed |
| [ADR-0013](../adr/ADR-0013-mongodb-primary-datastore.md) | MongoDB as primary datastore | **Accepted** |
| [ADR-0014](../adr/ADR-0014-segment-lock-documents.md) | Segment-lock documents for seat inventory | Proposed |
| [ADR-0015](../adr/ADR-0015-holds-and-manual-refund.md) | Ten-minute holds and manual refund on expiry conflict | **Accepted** |

---

## 20. Next steps

1. **Approve the remaining decisions in §18** and mark the corresponding ADR `Accepted` or `Rejected`.
2. **Confirm gateway details** with SSLCOMMERZ: sandbox store credentials, IPN registration, and the correct `product_profile` for rail tickets.
3. **Resolve `Q-18`** (scale targets) so performance and DR numbers can be fixed.
4. **Select the email provider and hosting target.**
5. **Confirm the MongoDB hosting plan** supports multi-document transactions and the required write concern.
6. **Then** proceed to implementation planning — no code before ADRs are accepted.
