# 10 — Development Roadmap: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | 10 — Development Roadmap |
| Status | **Confirmed stack** (ADR-0003, ADR-0004); remaining plan **Proposed** |
| Inputs | `AGENTS.md`, `docs/01`–`docs/09`, `docs/api/06-api-specification.md`, ADR-0001–ADR-0015 |
| Scope | Ordered **MVP** implementation plan only; no application code is defined here |
| Audience | Product owner, engineering, QA, operations |

> **Reading guide.** This roadmap sequences the approved MVP slice in `docs/02` §6: *search → select → hold → passengers → pay → confirm → ticket → view → cancel → refund*, plus the administration needed to make inventory sellable and the support tooling needed to resolve money exceptions.
>
> **Binding decisions.** The TypeScript stack (ADR-0003, **Accepted**) and Better Auth + JWT authentication (ADR-0004, **Accepted**); MongoDB 7+ with a replica set in every environment (ADR-0013, **Accepted**); a **10-minute hold with no extension** and manual refund on hold-expiry conflict (ADR-0015, **Accepted**); payments are **SSLCOMMERZ sandbox only** (ADR-0005, currently Proposed but explicitly fixed by product decision). ADR-0002 and ADR-0006 are superseded and must not be implemented.
>
> **Implemented now.** The admin dashboard and Admin User Management (list, search, role update, self-role block, last-admin guard) are implemented in the Express API behind JWT verification. The Next.js admin user APIs have been removed. The booking, inventory, payment, refund, and worker modules remain planned.
>
> **Approval gate.** `docs/04` §20 requires the remaining ADRs to be accepted before implementation starts. All policy values (fees, cut-offs, quotas, SLA, performance targets) remain configuration from `docs/03`; no value is guessed here.

---

## 1. Sequencing

```
R0 approval gate → R1 setup → R2 database → R3 auth → R4 railway catalogue
→ R5 holds/booking → R6 payment/confirmation → R7 cancellation/refunds/support
→ R8 passenger frontend + R9 admin dashboard → R10 assurance → R11 deployment
```

R8 and R9 may be prepared in parallel once their API and decision gates are closed, but neither may be built against an unaccepted contract.

## 2. Milestones

| ID | Milestone | Depends on | Scope | Completion criteria |
| --- | --- | --- | --- | --- |
| **R0** | Decision and ADR gate | — | Accept ADR-0001, 0005, 0007–0012 and 0014; ADR-0003/0004 and ADR-0013/0015 are already Accepted; resolve the proposed-role matrix conflict between `docs/02` §3 and `docs/api/06` §3; close `Q-08`, `D-15`, `D-25`, `D-38` before screen/build work; confirm sandbox store credentials, IPN URL and `product_profile` | ADR index updated; open decisions named rather than guessed; no build task starts against a Proposed ADR (`docs/04` §20) |
| **R1** | Project setup | R0 | Repository and module boundaries from `docs/04` §1; confirmed TypeScript stack (Next.js + Express); separate frontend/backend deploys; lint → typecheck → unit → integration → build pipeline; environment-variable validation and secret store integration | CI pipeline green on a clean checkout; no unapproved dependency; startup fails on invalid or live-payment configuration; local/CI MongoDB replica set available |
| **R2** | Database foundation | R1 | MongoDB 7+ replica set; validators and indexes from `docs/05`; partial unique `seatLocks` index; uniqueness guards for idempotency, `tranId`, provider events, tickets and refunds; `jobs`, `outboxEvents` and `auditLog`; forward-only migration script; seed reference catalogue | Index introspection matches `docs/05` §11; migration applied to a production-like copy (`N-04`); majority write concern verified; no standalone `mongod` in integration/CI |
| **R3** | Authentication and access control | R2 | Better Auth in Next.js (registration, sign-in, social sign-in, password recovery, sessions); JWT plugin and JWKS; Express JWT verification, CORS, deny-by-default role middleware; ownership checks; audit on role and account changes. Admin User Management is already implemented | `S-01`–`S-18`, `U-06`, `I-01`, `A-01`–`A-05` pass; invalid/expired/wrong-audience tokens rejected; another user's resources return `403 NOT_OWNER` |
| **R4** | Railway catalogue and search | R3 | Stations, trains, routes, travel classes, schedules, runs, composition, fares, sales state and run materialisation; search by origin/destination/date/party size; day offsets and operating-day rules | `A-06`, `A-07`, `E-06` pass; `NO_SERVICE` and `SOLD_OUT` remain distinct result states; publish overlap and capacity violations conflict; search does not scan historical bookings |
| **R5** | Availability, holds and booking core | R4; ADR-0007/0014 accepted; `D-15`, `Q-08` closed | Segment-aware availability; seat or class selection per `D-15`; 10-minute server-clock hold; sweeper and single bounded reclaim; passenger capture; booking creation; hold release | `I-02`–`I-04`, `I-14`, `A-08`–`A-10`, `E-02` pass; zero partial holds and zero double-sales under concurrency; payment initiation does **not** extend expiry |
| **R6** | Sandbox payment, confirmation and ticketing | R5; ADR-0005 accepted; sandbox credentials/IPN registered | `PaymentGateway` port with one SSLCOMMERZ sandbox adapter; initiate/redirect, IPN, Validation API, transaction query, dedupe, monotonic states; confirmation transaction; one ticket per passenger; reconciliation case and manual refund obligation on conflict | `I-05`–`I-10`, `I-15`, `A-11`–`A-13`, `E-01`, `E-03` pass; redirect alone never confirms; amount/currency/`tran_id` verified server-side; `PAYMENT_CONFLICT` produces no ticket and no auto-refund; no raw card data |
| **R7** | Cancellation, refunds and support console | R6; fee/cut-off decisions (`D-37`, `D-39`) configured | Cancellation quote and confirm; seat release; refund request; support lookup, reconciliation-case handling and manual refund processing; Finance-only refund actions; audit every mutation | `I-11`–`I-13`, `A-14`, `A-15`, `E-04` pass; total refunds never exceed captured amount; stale quotes conflict; no post-booking change or partial cancellation affordance unless `D-25`/`D-38` are approved |
| **R8** | Passenger frontend | R3–R7; `Q-08`, `D-15`, `D-25`, `D-38`; UI palette/dependency policy approved | Passenger pages `P-01`–`P-14` (including `P-14a`–`P-14d`) from `docs/07`; eight required states per screen; server-seeded hold timer; accessible seat grid plus list/"choose for me"; payment hand-off only; booking history and ticket detail; no in-app change control | `E-01`–`E-05`, `E-07` pass at mobile width and by keyboard; problem+json codes map to documented copy; browser clock never drives expiry |
| **R9** | Admin and support dashboard | R7, R8; proposed-role matrix resolved | Admin User Management is implemented (users list/search, role update, self-role guard, last-admin guard). Remaining admin pages from `docs/07`: catalogue, schedule/composition/fare/sales management; bookings, cases, refunds and read-only reports; destructive-action confirmation and impact panels | `A-03`, `A-15`, `A-16`, `E-06` pass; every action server-authorised and audited; `403` handled where catalogue access is undecided |
| **R10** | Testing and assurance gate | R1–R9 | Run the full `docs/09` suite and close applicable `docs/08` items; accessibility audit; fault injection; reconciliation check; measured concurrency/latency using the defined methods | All applicable U/I/A/E/N tests pass; zero double sales, partial holds, duplicate charges or tickets in `PAYMENT_CONFLICT`; no security blocker; if `Q-18` is still open, record measurements and keep numeric targets unresolved |
| **R11** | Deployment and release | R10 | Local → CI → staging → production per `docs/04` §15; forward-only migrations before deploy; managed secret store; backups and restore drill; health checks, alerts and rollback; production uses SSLCOMMERZ **sandbox only** | Pipeline in `docs/04` §15.3 green; `E-01`–`E-07` pass on staging with sandbox; restore drill recorded; no live credential pattern in any environment; manual release approval and rollback exercised |

## 3. Decision gates by milestone

| Decision / conflict | Blocks | Why |
| --- | --- | --- |
| Remaining ADRs in `docs/04` §18 | R0 → all build work | Architecture, API and job decisions are not binding until Accepted; the stack and authentication are already Accepted (ADR-0003, ADR-0004) |
| Proposed-role matrix (`docs/02` §3 vs `docs/api/06` §3) | R9 | One authoritative role matrix is required before guards and navigation are final; the implemented admin UI uses `PASSENGER`/`OPERATOR`/`ADMIN` only |
| `Q-08` (guest vs account), `D-15` (seat vs class selection) | R5, R8 | Decide whether two account flows and four seat-selection screens exist |
| `D-25` (changes), `D-38` (partial cancellation) | R7, R8 | MVP deliberately excludes both unless approved |
| `D-37`, `D-39` (cut-offs and fee tiers) | R7 | Cancellation and refund copy/controls depend on configured values |
| `Q-17` (report columns/export) | R9 | Report export shape is undecided |
| `D-33` / `DEP-02` (notification channel) | R0, R11 | Delivery provider is unselected; no channel is assumed |
| `Q-18` (scale and DR targets) | R10, R11 | Measurement method exists; numeric pass/fail target does not |
| `risk_level=1` policy, admin MFA | R10 | Listed in `docs/08`/`docs/09` but not MVP controls without approval |
| UI palette and UI dependency policy | R8 | `docs/07` §14 leaves both open; build uses approved in-repo tokens only |

## 4. Known inconsistencies affecting sequencing

| Item | Detail | Roadmap handling |
| --- | --- | --- |
| Notifications | `docs/02` §6 lists notifications in the MVP, but `DEP-02`/`D-33` are open and `docs/07` omits notification delivery | R0 records the decision; no provider or channel is scheduled |
| Catalogue roles | `docs/02` §3 grants catalogue management to Ops Admin only; `docs/api/06` §3 also grants it to `SYS_ADMIN` | R9 waits for one authoritative answer; UI hides the navigation meanwhile |
| Manual refund actor | `FR-808` and ADR-0005 say support; `docs/api/06` §3 grants `EP-33` to `FINANCE` only; `docs/07` uses Finance-only actions | R7/R9 wire the approved role only after correction |
| Payment-initiation rate limit | `docs/04` §9.1 lists it; `docs/api/06` §1.12 omits it | R3/R10 keep the control open until the contract is corrected |
| Superseded ADRs | ADR-0002 (PostgreSQL) and ADR-0006 (exclusion constraint) are superseded by ADR-0013/0014 | R1/R2 implement MongoDB and segment locks only |

## 5. Explicitly excluded from this roadmap

Live payments or live credentials; automatic refunds; hold extension; operator integration; waitlist/RAC; quotas; charting; post-booking changes; partial cancellation; loyalty/referrals; multi-currency or multi-language; native apps; dark mode; and any unapproved library or design system.
