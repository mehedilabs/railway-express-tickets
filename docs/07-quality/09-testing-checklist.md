# 09 — Testing Checklist: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | 09 — Testing Checklist |
| Status | **Proposed — requires approval** |
| Inputs | `docs/02` (FR/NFR), `docs/03` (INV/BR), `docs/05`, `docs/api/06`, `docs/07`, `docs/08` |
| Scope | Essential MVP tests across unit, integration, API, and end-to-end levels |
| Audience | Backend, frontend, QA, CI owner |

> **Reading guide.** Test IDs are stable so a defect report can cite them. A test is "done" only when it fails on a deliberately broken implementation. ✅ covers an approved requirement or invariant. 🟡 covers a Proposed ADR or open decision — implement the test shape, but do not assert an undecided value. ❓ has no requirement yet.
>
> **Environment rule.** Unit tests need no infrastructure. Integration and API tests run against an **ephemeral MongoDB replica set** — a standalone `mongod` cannot run the confirmation transactions (ADR-0013 **Accepted**). CI uses a mock gateway adapter; only staging/manual verification uses SSLCOMMERZ **sandbox**, never live credentials (ADR-0005, ADR-0012). Time-dependent tests use a server-controlled clock; the browser clock is never authoritative (`INV-15`).

---

## 1. Unit tests

| ID | Test | Source |
| --- | --- | --- |
| U-01 | Money arithmetic in integer minor units: fare × passengers, fee subtraction floored at zero, no floating-point drift | `FR-206`, `FR-802`, `docs/05` §1 |
| U-02 | Segment enumeration and overlap `[i, j)`; a seat free on one segment but busy in the range is rejected | `INV-04`, `FR-202` |
| U-03 | Availability across a journey is the worst segment's free count | `BR-6.3`, `FR-203` |
| U-04 | State machines reject illegal transitions for booking, payment, refund, and hold; terminal states are immutable | `INV-07`, `docs/03` §8 |
| U-05 | Idempotency fingerprint: same key + same payload → replay; same key + different payload → reuse conflict | `FR-502`, ADR-0007 🟡 |
| U-06 | Boundary validation for every documented field format, including reference, `tranId` ≤30, ids, and `amountMinor` bounds | `docs/api/06` §1.3, §1.5 |
| U-07 | TTL and cut-off calculations use the server clock only; a client-supplied `now` is ignored | `FR-303`, `INV-15` |
| U-08 | Gateway adapter maps requests/responses correctly and the startup guard rejects non-sandbox base URLs and live credential patterns | ADR-0005 🟡, ADR-0012 🟡 |

## 2. Integration tests (real replica set, mock gateway)

| ID | Test | Source |
| --- | --- | --- |
| I-01 | Better Auth sign-in → JWT issued → Express verifies signature, `iss`, `aud`, and `exp`; an invalid or expired token returns `401 TOKEN_INVALID`; a revoked Better Auth session stops issuing new tokens | `FR-903`, ADR-0004 **Accepted** |
| I-02 | Hold creation inserts every required seat-segment lock in one transaction; a duplicate key `11000` aborts all of them | `FR-301`, `FR-307`, ADR-0014 🟡 |
| I-03 | Expired lock is reclaimable once via conditional update with matched-count check; a second conflict yields `SEAT_UNAVAILABLE` | `FR-304`, `docs/05` §11.4 |
| I-04 | **Concurrent bookings:** two principals request the same seat and segment; exactly one wins, the other gets `SEAT_UNAVAILABLE`, and no partial hold or double occupancy exists | `INV-04`, `NFR-202`, `NFR-103` 🟡 `Q-18` |
| I-05 | Confirmation: hold still active → `HELD` becomes `CONFIRMED` | `docs/05` §11.5 |
| I-06 | Confirmation: hold expired but seat free → new `CONFIRMED` locks are inserted and booking confirms | `FR-311`, ADR-0015 **Accepted** |
| I-07 | Confirmation: hold expired and seat reassigned → `PAYMENT_CONFLICT`, reconciliation case, manual refund obligation, **no ticket**, **no auto-refund** | `FR-309`, ADR-0015 **Accepted** |
| I-08 | Idempotency records persist and replays return the original status and body, including failures | `FR-502`, ADR-0007 🟡 |
| I-09 | Duplicate IPN by `providerEventId` is a no-op; an earlier-stage event cannot overwrite a later-stage payment state | `FR-503`, `FR-504` |
| I-10 | Exactly one ticket per passenger; a duplicate insert is rejected; an outbox event is written in the same transaction | `FR-602`, `INV-08` |
| I-11 | Cancellation releases exactly the cancelled passengers' segments and creates one idempotent refund record | `FR-705`, `FR-801` |
| I-12 | Total refunds for a booking never exceed captured amount | `FR-804`, `INV-11` |
| I-13 | Every money/inventory mutation writes an immutable audit record with actor, action, subject, and time | `FR-1201`, `FR-1202` |
| I-14 | Expiry sweeper marks holds and locks `EXPIRED` without preventing immediate reallocation | `FR-304`, ADR-0008 🟡 |
| I-15 | Gateway mock: initiate → validate → query → manual refund; validation failure and unavailable provider paths behave as specified | ADR-0005 🟡, ADR-0012 🟡 |

## 3. API tests

| ID | Test | Source |
| --- | --- | --- |
| A-01 | Better Auth register → sign-in → session read → sign-out → session rejected; identical generic error for unknown email and wrong password | `FR-901`–`FR-903` 🟡 `Q-08`, ADR-0004 **Accepted** |
| A-02 | Express CORS rejects an unlisted origin; Better Auth rate-limits sign-in, sign-up, and recovery → `429` with `Retry-After` | `NFR-305`, ADR-0004 **Accepted** |
| A-03 | Authorization matrix: each implemented role (`PASSENGER`, `OPERATOR`, `ADMIN`) × each protected endpoint returns allowed or `403 FORBIDDEN`; an unknown role is denied by default | `NFR-303`, `docs/api/06` §1.7 |
| A-04 | Ownership: a second account gets `403 NOT_OWNER` on every booking, hold, payment, refund, and ticket resource | `R-01`, `FR-905` |
| A-05 | Public by-reference lookup: unknown reference and wrong verification produce the same `404` and are rate-limited | `FR-701` 🟡 `Q-08` `Q-28` |
| A-06 | Search: valid result includes departure, arrival with day offset, duration, classes, availability, party total; sorting and cursor pagination work | `FR-105`, `FR-106`, `FR-110` |
| A-07 | Search rejection: same origin/destination → `400`; past date → `400`; beyond window → `422 ADVANCE_WINDOW_EXCEEDED`; `NO_SERVICE` distinct from `SOLD_OUT` | `FR-102`–`FR-104`, `FR-108` 🟡 `Q-22` |
| A-08 | Availability: sold-out class is not selectable; seat map exposes only seats free for the whole journey; availability marked advisory | `FR-204` 🟡 `D-15`, `FR-207`, `FR-107` |
| A-09 | Holds: `201` atomically; `409 SEAT_UNAVAILABLE` names affected seats; `409 HOLD_LIMIT_EXCEEDED`; missing/replayed idempotency key; `204` on release | `FR-301`, `FR-306`–`FR-308`, `FR-501` |
| A-10 | Booking creation: passenger/seat count mismatch → `422`; hold expired → `409`; owner can read the resulting booking | `FR-405`, `FR-702` |
| A-11 | Payment: initiate returns a gateway URL and a server-snapshotted amount; out-of-range total → `422`; live attempt already exists → `409`; status endpoint reflects server state | `FR-501`, `FR-508`–`FR-510` |
| A-12 | Payment callbacks: success, fail, cancel, duplicate, tampered amount/currency, out-of-order event, and Validation API unavailable each produce the specified state and code | `FR-503`, `FR-504`, `FR-510` |
| A-13 | Browser redirect with `status=success` and no validated payment never confirms a booking | `FR-510`, ADR-0005 |
| A-14 | Cancellation: quote shows fee and refund; confirm → `CANCELLED` + refund `REQUESTED`; after cut-off → `422`; stale quote → `409 QUOTE_STALE` | `FR-703`–`FR-708` 🟡 `D-37` |
| A-15 | Support/refund: role-gated approval and processing, manual refund recorded against the case, case cannot close with money outstanding | `FR-808`, `FR-809`, `FR-1103` 🟡 `Q-13` |
| A-16 | Admin: stations, trains, routes, schedules, runs, composition, fares, sales; publish overlap → `409`; capacity below occupancy → `409`; audit and reports are read-only | `FR-1001`–`FR-1012`, `FR-1203` 🟡 `Q-17` |
| A-17 | Error contract: every failure is `application/problem+json` with a stable `code`, field errors where applicable, and `X-Request-Id`; no stack trace, query text, or PII | `docs/api/06` §2, `NFR-503` |
| A-18 | Idempotency required on exactly the seven mutating endpoints documented in `docs/api/06` §1.8 | `FR-501`, `FR-502` |
| A-19 | Admin users: `ADMIN` lists/searches users without auth fields; non-admin gets `403`; self-role change gets `403 SELF_ROLE_CHANGE_FORBIDDEN`; demoting the last administrator gets `409 LAST_ADMIN_REQUIRED`; concurrent demotions cannot both pass | `docs/api/06` §15, `NFR-303`, `INV-14` |

## 4. Essential end-to-end tests (browser, sandbox only)

| ID | Journey | Source |
| --- | --- | --- |
| E-01 | Search → choose journey/class/seats → passenger details → pay → confirmation and one ticket per passenger | `J-01`–`J-04`, `FR-601` |
| E-02 | Hold expires during checkout (shortened test TTL) → expiry modal → reselect seats; no charge | `FR-302`, `FR-308`, `docs/07` §8.6 |
| E-03 | Payment conflict: hold expires, seat is reassigned, payment captured → conflict screen → case opened → approved refund actor processes manual refund (`EP-33`) → booking shows refund completed | `FR-309`, `FR-808`, ADR-0015, `docs/api/06` §3 |
| E-04 | View booking, quote cancellation, confirm, and observe refund status | `J-05`, `FR-702`, `FR-706` |
| E-05 | Sign in, view own bookings, attempt another user's booking → denied | `R-01`, `FR-905` |
| E-06 | Admin publishes a schedule, sets composition and fares, opens sales; the run appears in search | `J-07`, `FR-1005`, `FR-1008` |
| E-07 | Mobile-width funnel and keyboard-only seat selection (grid and list views) complete without a pointer | `NFR-502`, `docs/07` §9–§10 |

## 5. Security, non-functional, and assurance

| ID | Check | Source |
| --- | --- | --- |
| N-01 | Close every applicable item in `docs/08`; authorization matrix, injection payloads, anti-enumeration, CSRF, and secret scan pass | `NFR-303`–`NFR-308`, `docs/08` |
| N-02 | Concurrency and search latency measured with the defined method; numeric targets remain open until `Q-18` is answered | `NFR-101`–`NFR-105` ❓ `Q-18` |
| N-03 | Fault injection: no confirmed booking, payment, or occupancy record is lost; reconciliation reports zero unresolved divergence | `NFR-201`, `NFR-203` |
| N-04 | Index/validator migration applied on a copy of production-like data and rolled forward | `NFR-605` |
| N-05 | CI enforces type safety and rejects unapproved dependencies; critical invariants have automated coverage | `NFR-603`, `NFR-604` |
| N-06 | Accessibility audit of core journeys and the seat map passes the approved level | `NFR-501` 🟡, `NFR-502` ✅ |

## 6. Coverage map

| Area | Primary tests |
| --- | --- |
| Authentication and sessions | U-06, I-01, A-01, A-02, E-05 |
| Authorization and ownership | A-03, A-04, A-15, A-16, E-05, N-01 |
| Train search | U-02, A-06, A-07, E-01, N-02 |
| Seat availability | U-02, U-03, A-08, I-02, I-04 |
| Concurrent bookings | I-02, I-03, I-04, N-02 |
| 10-minute holds | U-07, I-02, I-03, I-05–I-07, I-14, A-09, E-02 |
| Payment callbacks | U-08, I-08, I-09, I-15, A-11–A-13, E-03 |
| Cancellations and refunds | U-01, I-11, I-12, A-14, A-15, E-04 |
| Audit, reliability, deployment safety | I-10, I-13, N-03, N-04, N-05 |

## 7. Exit criteria

- Every approved FR/NFR mapped above has a passing automated test; no critical invariant relies on a manual step (`NFR-603`).
- Zero double sales, zero partial holds, zero duplicate charges, zero tickets in `PAYMENT_CONFLICT`.
- `E-01`–`E-07` pass against a local replica set and against staging with SSLCOMMERZ sandbox.
- N-01 has no open blocker, and no live credential pattern exists in any environment configuration.

## 8. Not testable until decided

Guest booking (`Q-08`), post-booking changes (`D-25`), partial cancellation (`D-38`), seat-level vs class-level selection (`D-15`), fare model (`D-12`), cut-off and fee tiers (`D-37`, `D-39`), report columns/export format (`Q-17`), notification delivery (`D-33`), `risk_level=1` policy, admin MFA, payment-initiation rate-limit contract gap (`docs/04` §9.1 vs `docs/api/06` §1.12), manual refund actor conflict (`FR-808` vs `EP-33`), and numeric performance/DR targets (`Q-18`). Write the test skeleton only when the decision is closed; do not assert an invented value.
