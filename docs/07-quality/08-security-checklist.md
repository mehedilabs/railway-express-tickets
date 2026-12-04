# 08 — Security Checklist: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | 08 — Security Checklist |
| Status | **Confirmed authentication** (ADR-0003, ADR-0004); remaining controls **Proposed** |
| Inputs | `docs/01`–`docs/05`, `docs/api/06-api-specification.md`, `docs/07`, ADR-0003, ADR-0004, ADR-0005, ADR-0007, ADR-0011–ADR-0015 |
| Scope | Essential MVP controls and the evidence required to close them |
| Audience | Backend, frontend, QA, operations, security reviewer |

> **Reading guide.** Each row is a check, not a new requirement. `ID` is stable so a review can cite it; **Evidence** is what must exist before the box is ticked. ✅ follows an approved requirement or an **Accepted** ADR. 🟡 follows a Proposed ADR or an open decision. ❓ has no requirement yet and is listed only so it is not forgotten.
>
> **Binding decisions.** The TypeScript stack (ADR-0003, **Accepted**) and Better Auth + JWT authentication (ADR-0004, **Accepted**); MongoDB 7+ replica set in every environment (ADR-0013, **Accepted**); 10-minute holds with no extension; manual refund and no auto-refund on payment conflict (ADR-0015, **Accepted**); SSLCOMMERZ **sandbox only** (Q-11 resolved, ADR-0005). ADR-0005 itself is still **Proposed**, so adapter details remain conditional on acceptance; the no-live/no-other-provider rule is fixed. Every other ADR is also **Proposed** — a control that depends on one is conditional on its acceptance.
>
> **Out of scope:** penetration-test reports, third-party certifications, and controls for capabilities the MVP does not have (live payments, external identity provider, notification delivery).

---

## 1. Authentication and tokens

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-01 | **Better Auth is the only credential store.** Passwords are hashed by Better Auth; no plaintext or reversible storage exists in either application | `FR-902`, ADR-0004 ✅ | Configuration review + sign-up/sign-in test |
| S-02 | The Better Auth session cookie is `HttpOnly`, `Secure`, and `SameSite`; the JWT is never stored in `localStorage` or a long-lived cookie and is sent only as `Authorization: Bearer` | ADR-0004 ✅, `docs/api/06` §1.6 | Cookie/header inspection + client storage review |
| S-03 | Express verifies the JWT signature against the Better Auth JWKS endpoint and checks `iss`, `aud`, `exp`, and `nbf`; no shared JWT secret exists in Express | ADR-0004 ✅ | Code review + valid/expired/wrong-issuer token tests |
| S-04 | The JWT lifetime is short (15 minutes by default) and the Better Auth session lifetime is configured; both come from configuration, not code | ADR-0004 ✅ | Config review + expiry test |
| S-05 | Sign-out revokes the Better Auth session; an already-issued JWT expires within its TTL; rotating the JWT signing key invalidates outstanding tokens | `FR-903`, ADR-0004 ✅ | Revocation and key-rotation tests |
| S-06 | Rate limit Better Auth sign-in, sign-up, and password-recovery endpoints per IP and per account with generic errors; payment-initiation limit remains open — `docs/api/06` §1.12 does not define it | `NFR-305`, ADR-0004 ✅, `docs/api/06` §1.12 | Rate-limit and message-equality tests; contract gap recorded |
| S-07 | Better Auth session refresh/rotation behaviour is verified; no bearer token outlives its configured TTL | ADR-0004 ✅ | Session-refresh test + token-age comparison |
| S-08 | Credential recovery returns the same success message whether or not the account exists | `FR-904` 🟡 `Q-08` | Response-equality test, once accounts are approved |
| S-09 | Admin TOTP MFA | `docs/04` §18 #14 ❓ | **Not an MVP control.** Listed only; no FR exists |

## 2. Authorization and roles

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-10 | Deny by default: Express middleware verifies the JWT and role **server-side** before the use case; hiding UI is not enforcement | `NFR-303`, `docs/04` §9.2 | Role matrix test over every protected endpoint |
| S-11 | Implemented roles are exactly `PASSENGER`, `OPERATOR`, and `ADMIN`. The broader proposed roles (`SUPPORT`, `OPS_ADMIN`, `FINANCE`, `SYS_ADMIN`, `AUDITOR`) are not enforced until approved and built | `docs/02` §3, ADR-0004 ✅, `docs/api/06` §1.7 | Enum review + unknown-role test |
| S-12 | Every money or inventory mutation, and every privileged action, writes an immutable audit record with actor, action, subject, and time. **Admin user role changes do not yet write an audit record** because the audit module is not implemented | `FR-1201`, `FR-1202`, `INV-14` | Audit assertion on each mutation path; currently an open gap for EP-58 |
| S-13 | Separation of duties between Ops Admin and Finance is **not enforced** until the question is closed; `EP-32`/`EP-33` are both `FINANCE` in the current contract | `R-03` 🟡 `Q-13`, `Q-32` | Skip until decided; do not invent an approval/processing split |
| S-14 | The broader role matrix is inconsistent between `docs/02` §3 and `docs/api/06` §3 — resolve before wiring the proposed roles | `docs/07` §2.2 ❓ | Written decision; one authoritative role matrix |

## 3. Booking ownership and reference privacy

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-15 | Ownership checked on **every** passenger-owned resource: holds, bookings, payments, refunds, tickets. Mismatch → `403 NOT_OWNER` | `R-01`, `docs/api/06` §1.7 | IDOR test with a second account on every resource |
| S-16 | Booking references are random, `^[A-Z0-9]{8,12}$`, and never derived from a sequential id | `FR-604`, `NFR-307` | Entropy review + sequence-correlation check |
| S-17 | `GET /bookings/by-reference` returns the **same** `404` for an unknown reference and a wrong verification factor | `docs/api/06` §1.7 anti-enumeration rule | Response-equality test |
| S-18 | No PII, verification factor, password, or session token in URLs, logs, or error bodies; contact details masked in support views | `docs/api/06` §2.2, `docs/07` §A-12 | Log and response-body review |

## 4. Input validation and injection

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-19 | Zod validates at the application boundary; MongoDB `$jsonSchema` validates structure at rest | ADR-0013, `docs/04` §8 | Schema review + rejection test for invalid documents |
| S-20 | Malformed JSON → `400 MALFORMED_REQUEST`; non-JSON body → `415`; field failures → `400 VALIDATION_FAILED` with `errors[]` | `docs/api/06` §1.2, §2.4 | API tests per code |
| S-21 | All query objects are parameterised. No string-built filters, user-controlled field names, or `$where` | `NFR-306`, `docs/04` §16 | Code review + injection payload test |
| S-22 | Client-supplied **amounts, authoritative instants, statuses, expiry times, and state fields** are never accepted | `docs/api/06` §1.4, §1.5 | Tampering tests on create/payment/cancel requests |
| S-23 | Unknown body fields fail with field-level `UNKNOWN_FIELD`; unknown query parameters are ignored per contract | `docs/api/06` §2.5, §1.9 | Boundary test |
| S-24 | Payload size, `limit` (1–100), passenger count, and concurrent holds are bounded from configuration | `docs/api/06` §1.9, `FR-306` 🟡 `D-24` | Limit tests |

## 5. MongoDB security

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-25 | Authentication enabled; TLS in transit; encryption at rest | `NFR-301`, `NFR-302` | Configuration audit |
| S-26 | Application connects with a least-privilege user; admin credentials are never used by the app | `docs/04` §16, ADR-0012 🟡 | Role/permission review of the app user |
| S-27 | Replica set in **every** environment, including local and CI; critical writes use `majority` | ADR-0013 **Accepted**, ADR-0012 🟡 | Deployment config + write-concern review |
| S-28 | `seatLocks` partial unique index `{runId, seatId, segmentIndex}` where `state ∈ {HELD, CONFIRMED}` exists exactly as specified | ADR-0014 🟡, `docs/05` §11 | Index introspection |
| S-29 | Uniqueness guards active: `bookings.idempotencyKey`, `paymentIntents.tranId`, `paymentEvents.providerEventId`, `tickets(bookingId, passengerId)`, `refunds.refundTransId` | `docs/05` §11.6, ADR-0007 🟡 | Index introspection + duplicate-insert test |
| S-30 | Backups exist and a restore has been drilled; RPO/RTO target still open | ADR-0012 🟡, `NFR-204` ❓ `Q-18` | Restore-drill record |

## 6. Concurrent reservations and 10-minute holds

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-31 | All locks for all passengers across all segments are inserted in one transaction in deterministic order; a duplicate key (`11000`) aborts the whole transaction | `FR-301`, `FR-307`, `INV-05`, ADR-0014 🟡 | Concurrent-hold test; zero partial holds |
| S-32 | Expiry is computed from the single authoritative server clock. TTL is 10 minutes from creation and is **not extended** by payment initiation | `FR-302`, `FR-303`, `FR-308`, ADR-0015 **Accepted** | Client-clock tampering test + payment-init test |
| S-33 | State transitions use conditional `findOneAndUpdate` with matched-count checks; no read-then-write decision | ADR-0014 🟡, `docs/05` §11 | Race test + code review |
| S-34 | An expired lock is reclaimable at the expiry instant, with **one** bounded reclaim retry; a still-conflicting attempt fails `SEAT_UNAVAILABLE` | `FR-304`, `docs/05` §11.4 | Reclamation test with and without sweeper |
| S-35 | Confirmation converts surviving `HELD` locks to `CONFIRMED`, otherwise inserts new `CONFIRMED` locks. On `11000`: abort, then record `PAYMENT_CONFLICT` + reconciliation case + **manual** refund obligation; no ticket, no auto-refund | `FR-309`, `FR-311`, ADR-0015 **Accepted** | Both expiry scenarios tested end to end |
| S-36 | Overload refuses new holds (`503 SERVICE_UNAVAILABLE`) instead of accepting unconfirmable ones | `NFR-104` | Overload test |
| S-37 | A hold is consumed exactly once, atomically with confirmation | `FR-305` | Replay test |

## 7. SSLCOMMERZ sandbox payments

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-38 | Startup rejects non-sandbox base URLs and live credential patterns; `PAYMENT_MODE=sandbox` is mandatory | ADR-0005 🟡, ADR-0012 🟡 | Startup tests with bad config |
| S-39 | No raw card data is stored, logged, or passed through the application; the hosted gateway page is the only card entry point | `FR-507`, `NFR-304` | Code and log audit |
| S-40 | Amount is snapshotted server-side; `tran_id` unique and ≤30 chars; callback URLs ≤255 chars; total within 10.00–500000.00 BDT | ADR-0005, `docs/api/06` §1.3, §1.5 | Boundary tests |
| S-41 | A browser redirect **never** confirms a booking. Confirmation requires a successful server-to-server Validation API response | `FR-510`, ADR-0005 | Success-redirect-only test |
| S-42 | Validation compares `tran_id`, amount, and currency with the stored intent; mismatch is rejected and alerted | ADR-0005 trust rules | Tampered callback test + alert check |
| S-43 | Payment transitions are monotonic; a later-stage event is never overwritten by an earlier one | `FR-504` | Out-of-order event test |
| S-44 | `Idempotency-Key` on the seven required mutations; replay returns the original outcome including failures; payload reuse → `409 IDEMPOTENCY_KEY_REUSED` | `FR-501`, `FR-502`, `docs/api/06` §1.8, ADR-0007 🟡 | Replay suite |
| S-45 | Manual refund is unique by `refundTransId`, recorded against the case with actor, amount, provider reference, and completion time; never automatic. Acting role is unresolved (`FR-808` says support; `EP-33` says `FINANCE`) | `FR-808`, `FR-809`, ADR-0015 **Accepted**, `docs/api/06` §3 | Conflict-to-refund test after the role conflict is resolved |
| S-46 | Total refunded for a booking never exceeds total captured | `FR-804`, `INV-11` | Multi-refund test |
| S-47 | `risk_level=1` is **not auto-confirmed**; policy is open | `docs/04` §18 #15 ❓ | Open item; no invented behaviour |

## 8. IPN / webhook security

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-48 | The IPN payload is untrusted: no state change until the Validation API confirms it. No signature is assumed | ADR-0005 trust rules | Direct POST with a forged but well-formed payload |
| S-49 | IPN is **rate-limit exempt** so callbacks are never throttled away | `docs/api/06` §1.12 | Burst-delivery test |
| S-50 | The event is durably recorded before a `200` response; duplicate `providerEventId` is a no-op | `FR-503`, ADR-0007 🟡 | Duplicate and repeated-delivery tests |
| S-51 | IPN URL is registered in the sandbox and kept short (≤255 characters) | ADR-0005, `docs/04` §20 #2 | Sandbox configuration record |
| S-52 | A lost callback is recovered by reconciliation using the transaction query API; validation failures and mismatches alert | `docs/04` §17, `NFR-602` | Missing-callback test + alert rule review |

## 9. Secret management and observability

| ID | Check | Source | Evidence |
| --- | --- | --- | --- |
| S-53 | All configuration via environment variables, schema-validated at startup; process fails fast on missing or invalid values | ADR-0012 🟡 | Startup tests |
| S-54 | Secrets live in a managed secret store; none in source, images, logs, or client bundles; rotation schedule defined and scoped to sandbox | `NFR-308`, ADR-0012 🟡 | Repository scan + secret-store review |
| S-55 | Logs redact JWTs, session cookies, passwords, card data, query text, and personal data; errors never expose stack traces or internal collection names | `docs/api/06` §2.2, `NFR-304`, ADR-0004 ✅ | Log sampling review + token-grep |
| S-56 | Every response carries `X-Request-Id`; `traceparent` is propagated | `NFR-601`, `docs/api/06` §1.11 | Trace review |
| S-57 | Failures in money or inventory paths raise alerts | `NFR-602` | Alert rule review |
| S-58 | Only personal data required by an approved rule is collected; gender and identity fields stay absent until `D-28`/`D-29` are decided | `NFR-401`, `FR-403`, `FR-404` | Data inventory review |
| S-59 | Express CORS allows only the configured frontend origin and the `Authorization` and `Content-Type` headers; no wildcard origin | ADR-0004 ✅ | Preflight test from an unlisted origin |
| S-60 | JWKS URL, issuer, and audience are validated at startup; a JWKS fetch or verification failure fails closed with `401`, never by trusting the token | ADR-0004 ✅ | Startup-config tests + invalid-signature test |

---

## Cross-document security gaps

| Gap | Conflict | Handling |
| --- | --- | --- |
| Payment-initiation rate limit | `docs/04` §9.1 lists it; `docs/api/06` §1.12 does not define it | S-06 stays open until the contract is corrected |
| Admin role-change audit | EP-58 is implemented, but the audit module does not exist yet; `INV-14` requires a record for every privileged action | S-12 remains open for EP-58 until the audit module lands |
| Manual refund actor | `FR-808` and ADR-0005 say support; `docs/api/06` §3 grants `EP-33` to `FINANCE` only | S-45 records the obligation; do not wire an unapproved role |
| Catalogue roles | `docs/02` §3 grants catalogue management to Ops Admin only; `docs/api/06` §3 also grants it to `SYS_ADMIN` | Resolve before finalising guards (S-14) |

## MVP exit gate

Implementation is security-complete only when S-01…S-60 that are neither marked ❓ nor blocked by an unaccepted ADR have passing evidence, **and** the Accepted decisions hold: Better Auth + JWT verification, replica set everywhere, majority writes, 10-minute non-extendable hold, no auto-refund, sandbox-only gateway. A failed S-25–S-29 (database), S-31–S-35 (concurrency), or S-38–S-45 (money) is a release blocker.

## Explicitly not in this MVP

Live payments or live credentials; third-party identity provider; opaque server-side sessions issued by Express; admin MFA; automatic refunds or hold extension; an approved `risk_level=1` policy; a notification channel; an unapproved personal-data field. Items marked ❓ are tracked here but require a requirement before any control is built.
