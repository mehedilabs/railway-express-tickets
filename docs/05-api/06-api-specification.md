# 06 — API Specification: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | API Specification |
| Project | Railway Ticket Booking System |
| Stage | 06 — Interface contract |
| Status | **Confirmed authentication** (ADR-0003, ADR-0004); remaining contract **Proposed** |
| Inputs | `docs/01`, `docs/02`, `docs/03`, `docs/04`, `docs/05`, ADR-0003, ADR-0004, ADR-0005, ADR-0007, ADR-0011 |
| Companion artefact | [`openapi.yaml`](openapi.yaml) — OpenAPI 3.1.0 |
| Audience | Frontend, backend, QA, security, support operations |
| Last updated | 2026-12-04 |

> **Scope.** This document defines the **HTTP contract only**: methods, URLs, authentication, authorization, parameters, request bodies, responses, status codes, and validation. It contains **no implementation, no controllers, no persistence code, and no client code**.
>
> **Authentication boundary.** Authentication is owned by **Better Auth** in the Next.js application at `/api/auth/*` (ADR-0004). The Express API exposes **no** registration, login, logout, or password endpoints. Clients obtain a short-lived JWT from Better Auth and send `Authorization: Bearer <token>` to Express. Express verifies the token against the Better Auth JWKS endpoint.
>
> **Approval status.** The stack and authentication decisions are accepted (ADR-0003, ADR-0004). MongoDB, the 10-minute hold, and manual refunds are accepted (ADR-0013, ADR-0015). The REST style is **Proposed** (ADR-0011). Business values that are still undecided appear as `🟡` or `❓` and are consolidated in §18. No undecided value is hard-coded into this contract; where a value is required, the contract says it is **configurable** and names the decision.

---

## 0. How to read this document

| Tag | Meaning |
| --- | --- |
| ✅ | Follows directly from an approved requirement, invariant, or accepted ADR |
| 🟡 | Provisional: depends on an open decision; the shape is stable, the value or policy is not |
| ❓ | The decision is missing; the endpoint or field is deliberately marked as blocked |

**Sources of truth.** Requirements are `docs/02` (`FR-*`, `NFR-*`, `AC-*`), invariants are `docs/03` (`INV-*`, `BR-*`), architecture is `docs/04`, storage is `docs/05`, and technical decisions are the ADRs. Where this document and those disagree, **they win** and this document is corrected.

**Conventions used below.** `→` means "responds with". `·` separates alternatives. `§` refers to a section of this document. Money is always `amountMinor` (integer, minor units) plus `currency`.

---

## 1. Global conventions

### 1.1 Base URL and versioning

| Aspect | Rule |
| --- | --- |
| Base path | `/api/v1` (ADR-0011) |
| Full URL example | `https://<host>/api/v1/bookings` |
| Versioning | Major version in the path. Breaking changes require `/api/v2`; additive changes do not |
| Deprecation | A deprecated endpoint returns `Deprecation` and `Sunset` headers and is documented before removal |
| Trailing slashes | Not significant; the server normalises them |
| Case | Paths are lower-case kebab-case; JSON fields are `camelCase` |

### 1.2 Media types

| Direction | Media type |
| --- | --- |
| Request and response bodies | `application/json; charset=utf-8` |
| Error responses | `application/problem+json; charset=utf-8` (RFC 9457) |
| Gateway IPN (inbound only) | `application/x-www-form-urlencoded` |
| Report export 🟡 `Q-17` | `text/csv` or `application/json` (format undecided) |

Unsupported request media types are rejected with `415 UNSUPPORTED_MEDIA_TYPE`.

### 1.3 Identifiers

| Identifier | Format | Notes |
| --- | --- | --- |
| Resource ids | Opaque string, 8–64 characters, `^[A-Za-z0-9_-]+$` | 🟡 `docs/05` §19 leaves `ObjectId` vs UUID open. Clients **must treat ids as opaque** and never parse them |
| Booking reference | `^[A-Z0-9]{8,12}$` | Human-usable, random, unguessable (`FR-604`, `NFR-307`) |
| `tranId` | `^[A-Za-z0-9-]{6,30}$` | SSLCOMMERZ limit ≤ 30 characters (ADR-0005) |
| `refundTransId` | `^[A-Za-z0-9-]{6,30}$` | Idempotency key for refunds (`FR-807`) |
| Ticket number | `^[A-Za-z0-9-]{6,40}$` | Opaque to clients |

### 1.4 Dates and times

| Field type | Format | Rule |
| --- | --- | --- |
| Instant | RFC 3339 UTC, e.g. `2026-11-30T09:15:00Z` | Server-generated only; clients never send authoritative instants |
| Service date | `YYYY-MM-DD` | Calendar date at the **origin station** |
| Station-local clock time | `HH:mm` (24-hour) | Only inside schedule definitions |
| Duration | Integer minutes | Derived, read-only |

**Single clock (`INV-15`).** Expiry, cut-off, and "today" are computed from the authoritative server clock. A client-supplied `now` is never accepted.

### 1.5 Money

| Aspect | Rule |
| --- | --- |
| Amount | `amountMinor`, integer, `int64`, minor units (poisha) |
| Currency | `currency`, ISO-4217, currently `BDT` |
| Precision | No decimals anywhere in the API. `1200.00 BDT` is `120000` |
| Client-supplied amounts | **Never accepted** for charges. Amounts are computed server-side and snapshotted |
| Gateway range | Payment totals must be 10.00–500000.00 BDT (`1000`–`50000000` minor) per ADR-0005 |

### 1.6 Authentication

| Aspect | Rule |
| --- | --- |
| Identity provider | **Better Auth** in the Next.js application at `/api/auth/*` (ADR-0004). It owns registration, sign-in, social sign-in, password recovery, and session storage |
| Token issuance | The Better Auth **JWT plugin** issues a short-lived JWT signed with an asymmetric key pair (default **EdDSA/Ed25519**). Clients obtain it from `GET /api/auth/token` or the `set-auth-jwt` response header |
| Transmission | `Authorization: Bearer <token>` on every authenticated Express request. The Express API does not accept the Better Auth session cookie as a credential |
| Verification | Express verifies the signature against `/api/auth/jwks` and checks `iss`, `aud`, `exp`, and `nbf`. It does not call Better Auth per request |
| Token lifetime | 15 minutes by default, configurable in the JWT plugin. The Better Auth session lifetime is longer and governs sign-in |
| Revocation | Better Auth revokes the session immediately; an already-issued JWT remains valid until it expires. Signing-key rotation invalidates outstanding tokens |
| CSRF | Not applicable to Express endpoints because they are Bearer-only. Better Auth protects its own cookie-based endpoints |
| Credential recovery | Provided by Better Auth; 🟡 depends on `Q-08` (accounts may not exist) |

> **Implementation status.** Better Auth is configured in `web/src/lib/auth.ts`; Express JWT verification and the admin user endpoints are implemented. The remaining endpoint families in this document are proposed.

### 1.7 Authorization

Server-side and deny-by-default (`NFR-303`). Express verifies the JWT, then applies role capabilities and ownership checks. The **implemented** roles are `PASSENGER`, `OPERATOR`, and `ADMIN`. The broader role matrix in `docs/02` (`SUPPORT`, `OPS_ADMIN`, `FINANCE`, `SYS_ADMIN`, `AUDITOR`) remains **proposed** and is not enforced until the corresponding modules are built.

| Failure | Response |
| --- | --- |
| Missing or malformed bearer token | `401 UNAUTHENTICATED` |
| Invalid signature, issuer, audience, or expired token | `401 TOKEN_INVALID` |
| Role lacks the capability | `403 FORBIDDEN` |
| Authenticated but not the owner | `403 NOT_OWNER` (never `404`, to avoid ambiguity for the owner) |
| Attempt to change one's own role | `403 SELF_ROLE_CHANGE_FORBIDDEN` |
| Attempt to remove the last administrator | `409 LAST_ADMIN_REQUIRED` |

> **Anti-enumeration rule.** Public lookups that accept a reference (`EP-17`) return the **same** `404` whether the reference is unknown or the verification factor is wrong.

### 1.8 Idempotency

| Aspect | Rule |
| --- | --- |
| Header | `Idempotency-Key`, 16–128 printable ASCII characters; a UUIDv4 is recommended |
| Required on | `POST /holds`, `POST /bookings`, `POST /bookings/{id}/payment`, `POST /bookings/{id}/cancellations`, `POST /support/bookings/{id}/cancellations`, `POST /support/refunds/{id}/process`, `POST /admin/runs/{id}/cancellations` |
| Scope | Per authenticated principal (or per session for guests) plus endpoint |
| Replay | Returns the **stored original response** (status and body), including failures (`FR-502`, ADR-0007) |
| Payload mismatch | Same key with a different request fingerprint → `409 IDEMPOTENCY_KEY_REUSED` |
| Concurrent replay | Second in-flight request → `409 IDEMPOTENCY_REQUEST_IN_PROGRESS` with `Retry-After` |
| Retention | Until the related booking is terminal plus a grace period; configurable 🟡 |
| Missing header | `400 IDEMPOTENCY_KEY_REQUIRED` |

### 1.9 Pagination, sorting, filtering

| Aspect | Rule |
| --- | --- |
| Style | Cursor-based (ADR-0011) |
| `limit` | Integer 1–100, default 20 |
| `cursor` | Opaque string returned as `page.nextCursor` |
| Response | `{ "items": [...], "page": { "nextCursor": string\|null, "hasMore": boolean, "limit": integer } }` |
| Sorting | `sort=<field>.<asc\|desc>`; allowed fields are listed per endpoint |
| Unknown query parameter | Ignored (forward compatibility); invalid values of known parameters → `400 VALIDATION_FAILED` |
| Maximum page cap | 100 items. 🟡 `Q-18` may lower it |

### 1.10 Caching

| Resource | `Cache-Control` |
| --- | --- |
| Stations and static reference data | `public, max-age=300` |
| Journey search and availability | `no-store` (time-sensitive; `FR-107`) |
| Holds, bookings, payments, refunds, support, admin | `no-store` |

### 1.11 Request correlation

| Header | Direction | Rule |
| --- | --- | --- |
| `X-Request-Id` | Response | Always present. Echoed from the request when it matches `^[A-Za-z0-9-]{8,64}$`, otherwise generated |
| `traceparent` | Both | W3C Trace Context, optional but propagated (`NFR-601`) |

### 1.12 Rate limiting

| Scope | Limit | Response |
| --- | --- | --- |
| Better Auth sign-in, sign-up, and password-recovery endpoints | Per IP and per account, configurable (`NFR-305`) | `429 RATE_LIMITED` + `Retry-After` |
| `GET /bookings/by-reference`, support lookups | Per principal, configurable | `429 RATE_LIMITED` |
| `POST /holds` | Per principal/session, configurable (`FR-306`) | `429 RATE_LIMITED` or `409 HOLD_LIMIT_EXCEEDED` |
| Gateway IPN | **Exempt** | Must never be throttled away |
| Numeric limits | ❓ Not specified in `docs/02`; see §18 | — |

---

## 2. Response contract

### 2.1 Success responses

| Kind | Shape |
| --- | --- |
| Single resource | The resource object directly, e.g. a `Booking`. No envelope |
| Collection | `{ "items": [...], "page": { ... } }` |
| Created resource | `201` with the resource and a `Location` header |
| State transition with a body | `200` or `201` with the resulting resource or result object |
| No content | `204` with an empty body |

### 2.2 Error responses

RFC 9457 `application/problem+json` with a stable machine-readable `code` and optional field errors (`docs/04` §13.2):

```json
{
  "type": "https://api.example.com/problems/seat-unavailable",
  "title": "Seat unavailable",
  "status": 409,
  "code": "SEAT_UNAVAILABLE",
  "detail": "Seats seat-3 and seat-4 are no longer available for this journey.",
  "instance": "/api/v1/holds",
  "requestId": "req_01J8Z4T7K9",
  "errors": [],
  "meta": { "affectedSeats": ["seat-3", "seat-4"] }
}
```

| Field | Required | Rule |
| --- | --- | --- |
| `type` | ✅ | Absolute URI identifying the problem class |
| `title` | ✅ | Short, human-readable, stable per `code` |
| `status` | ✅ | Must equal the HTTP status |
| `code` | ✅ | Stable `SCREAMING_SNAKE_CASE` machine code (§2.4) |
| `detail` | 🟡 | Human-readable, actionable, no PII, no stack traces, no internal identifiers |
| `instance` | ✅ | Request path |
| `requestId` | ✅ | Correlation id; safe to expose |
| `errors` | Optional | Field-level errors, each `{ field, code, message }` |
| `meta` | Optional | Non-sensitive structured context (e.g. `affectedSeats`, `retryAfterSeconds`) |

**Never included:** stack traces, SQL/query text, internal collection names, secrets, card data, full personal data, or another user's data.

### 2.3 Status code catalogue

| Status | Meaning in this API |
| --- | --- |
| `200 OK` | Read or state transition succeeded |
| `201 Created` | Resource created; `Location` present |
| `202 Accepted` | Long-running provider operation accepted (manual refund submission, export) |
| `204 No Content` | Idempotent action completed with no body (logout, hold release) |
| `400 Bad Request` | Malformed request or field validation failure |
| `401 Unauthorized` | Missing, malformed, invalid, or expired bearer token |
| `403 Forbidden` | Role or ownership failure |
| `404 Not Found` | Resource does not exist, or reference verification failed |
| `405 Method Not Allowed` | Method not supported for the path |
| `409 Conflict` | Concurrency, duplicate, or state conflict |
| `415 Unsupported Media Type` | Body is not JSON where JSON is required |
| `422 Unprocessable Entity` | Request is well-formed but violates a business rule |
| `429 Too Many Requests` | Rate limited; `Retry-After` present |
| `500 Internal Server Error` | Unexpected defect; generic message only |
| `502 Bad Gateway` | Provider returned an invalid or failed response |
| `503 Service Unavailable` | Overload or dependency unavailable; `Retry-After` present |

`400` is used **only** for input that can be corrected by changing the request. A rule that depends on server state (cut-off, capacity, hold expiry) is `409` or `422`, never `400`.

### 2.4 Error code registry

| Code | HTTP | Meaning | Source |
| --- | --- | --- | --- |
| `VALIDATION_FAILED` | 400 | One or more fields failed validation; `errors[]` populated | `FR-402`, `NFR-503` |
| `MALFORMED_REQUEST` | 400 | Body is not valid JSON or is structurally invalid | — |
| `IDEMPOTENCY_KEY_REQUIRED` | 400 | Required idempotency header missing | `FR-501` |
| `UNSUPPORTED_MEDIA_TYPE` | 415 | Non-JSON body | — |
| `UNAUTHENTICATED` | 401 | Missing or malformed bearer token | `ADR-0004` |
| `TOKEN_INVALID` | 401 | Invalid signature, issuer, audience, expired, or not-yet-valid token | `ADR-0004` |
| `FORBIDDEN` | 403 | Role lacks capability | `NFR-303` |
| `NOT_OWNER` | 403 | Authenticated but not the resource owner | `R-01` |
| `SELF_ROLE_CHANGE_FORBIDDEN` | 403 | Actor attempted to change their own role | `EP-58` |
| `LAST_ADMIN_REQUIRED` | 409 | Attempt to remove the last administrator | `EP-58` |
| `RESOURCE_NOT_FOUND` | 404 | Generic not found | — |
| `NO_PAYMENT_ATTEMPT` | 404 | Booking has no payment attempt yet | `FR-508` |
| `METHOD_NOT_ALLOWED` | 405 | Unsupported method | — |
| `SEAT_UNAVAILABLE` | 409 | A requested seat/segment is taken; no partial hold created | `FR-307`, `INV-04` |
| `HOLD_EXPIRED` | 409 | The hold is no longer active; re-select seats | `BR-7.6`, ADR-0015 |
| `HOLD_LIMIT_EXCEEDED` | 409 | Concurrent active hold cap reached | `FR-306`, `D-24` |
| `HOLD_ALREADY_CONSUMED` | 409 | Hold already used by a booking | `FR-305` |
| `IDEMPOTENCY_KEY_REUSED` | 409 | Same key, different payload fingerprint | `ADR-0007` |
| `IDEMPOTENCY_REQUEST_IN_PROGRESS` | 409 | Original request still executing | `ADR-0007` |
| `BOOKING_STATE_CONFLICT` | 409 | Operation not allowed from the current booking state | `INV-07` |
| `PAYMENT_STATE_CONFLICT` | 409 | Non-monotonic or duplicate payment transition | `FR-504` |
| `PAYMENT_ATTEMPT_EXISTS` | 409 | A live payment attempt already exists for this booking | `FR-501` |
| `PAYMENT_CONFLICT` | 409 | Booking is in `PAYMENT_CONFLICT`; only support may act | `FR-506` |
| `DUPLICATE_BOOKING_SUSPECTED` | 409 | Same passenger on overlapping segments | 🟡 `D-43` |
| `CAPACITY_BELOW_OCCUPANCY` | 409 | Capacity reduction would displace sold seats | `FR-1009`, `INV-06` |
| `SCHEDULE_OVERLAP` | 409 | Overlapping schedule for the same train | `FR-1012`, `D-09` |
| `IMMUTABLE_COMPOSITION` | 409 | Composition change after sales opened | `D-14`, `FR-1010` |
| `ROUTE_IN_USE` | 409 | Route referenced by a published schedule | `FR-1010` |
| `RESOURCE_EXISTS` | 409 | Unique key already exists (email, code) | — |
| `ROLE_ALREADY_GRANTED` | 409 | Role already assigned | `R-04` |
| `REFUND_STATE_INVALID` | 409 | Refund not in a state that permits the action | `FR-803` |
| `REFUND_AMOUNT_EXCEEDS_CAPTURED` | 409 | Refund total would exceed captured amount | `FR-804`, `INV-11` |
| `QUOTE_STALE` | 409 | Quoted refund no longer matches the current policy/state | 🟡 proposed |
| `CASE_NOT_OPEN` | 409 | Reconciliation case already resolved or closed | `FR-310` |
| `ADVANCE_WINDOW_EXCEEDED` | 422 | Service date beyond the booking window | `FR-104`, `D-10` |
| `SALES_CLOSED` | 422 | Run is not open for sale | `FR-1008` |
| `PASSENGER_SEAT_COUNT_MISMATCH` | 422 | Passenger count ≠ seats held | `FR-405` |
| `PAYMENT_AMOUNT_OUT_OF_RANGE` | 422 | Total outside gateway limits | ADR-0005 |
| `CANCELLATION_NOT_ALLOWED` | 422 | Cut-off passed or state forbids cancellation | `FR-708`, `BR-11.2` |
| `PARTIAL_CANCELLATION_UNSUPPORTED` | 422 | Partial cancellation not approved | 🟡 `D-38` |
| `CHANGES_UNSUPPORTED` | 422 | Post-booking changes not supported | `FR-707`, `D-25` |
| `GUEST_BOOKING_NOT_SUPPORTED` | 422 | Guest flow disabled | 🟡 `Q-08` |
| `RUN_NOT_CANCELLABLE` | 422 | Run already departed, completed, or cancelled | `FR-1011` |
| `STOP_SET_MISMATCH` | 422 | Schedule stops do not match the route | `FR-1004` |
| `STATION_INACTIVE` | 422 | Referenced station is inactive | `FR-1001`, `D-04` |
| `IDENTIFIER_REQUIRED` | 400 | Support search needs at least one identifier | `FR-1101` |
| `RATE_LIMITED` | 429 | Too many requests; `Retry-After` present | `NFR-305` |
| `INTERNAL_ERROR` | 500 | Unexpected defect | — |
| `GATEWAY_ERROR` | 502 | Provider invalid response or validation failure | `FR-510` |
| `GATEWAY_UNAVAILABLE` | 503 | Provider unreachable | `FR-509` |
| `SERVICE_UNAVAILABLE` | 503 | Overload; new holds refused safely | `NFR-104` |

### 2.5 Field-level error codes

Used inside `errors[].code` when the top-level code is `VALIDATION_FAILED`:

`REQUIRED` · `TYPE` · `FORMAT` · `LENGTH` · `RANGE` · `ENUM` · `UNKNOWN_FIELD` · `DATE_IN_PAST` · `ORIGIN_DESTINATION_SAME` · `STATION_UNKNOWN` · `INVALID_TIME` · `NON_CONTIGUOUS` · `DUPLICATE_VALUE` · `TOKEN_INVALID` · `TOKEN_EXPIRED` · `TOKEN_USED` · `PASSWORD_TOO_WEAK` · `TIMEZONE_INVALID`

---

## 3. Authorization matrix and endpoint index

| ID | Method and path | Purpose | Access |
| --- | --- | --- | --- |
| EP-01–EP-06 | `/api/auth/*` (Better Auth, Next.js) | Registration, sign-in, sign-out, session read, password recovery | Per Better Auth 🟡 `Q-08` |
| EP-07 | `GET /api/v1/stations` | Station lookup | Public |
| EP-08 | `GET /api/v1/stations/{code}` | Station detail | Public |
| EP-09 | `GET /api/v1/journeys/search` | Journey search | Public |
| EP-10 | `GET /api/v1/journeys/{runId}/availability` | Per-class availability and optional seat map | Public |
| EP-11 | `POST /api/v1/holds` | Create a 10-minute hold | `PASSENGER` 🟡 `Q-08` |
| EP-12 | `GET /api/v1/holds/{holdId}` | Read a hold | Owner |
| EP-13 | `DELETE /api/v1/holds/{holdId}` | Release a hold | Owner |
| EP-14 | `POST /api/v1/bookings` | Create a booking from a hold | `PASSENGER` 🟡 `Q-08` |
| EP-15 | `GET /api/v1/bookings` | List my bookings | Owner |
| EP-16 | `GET /api/v1/bookings/{bookingId}` | Read a booking | Owner · `SUPPORT` · `OPS_ADMIN` · `FINANCE` · `SYS_ADMIN` · `AUDITOR` |
| EP-17 | `GET /api/v1/bookings/by-reference` | Retrieve a booking by reference | Public with verification 🟡 `Q-08`, `Q-28` |
| EP-18 | `PATCH /api/v1/bookings/{bookingId}` | Documented refusal of post-booking changes | Owner |
| EP-19 | `GET /api/v1/bookings/{bookingId}/tickets` | List tickets | Owner · privileged read roles |
| EP-20 | `POST /api/v1/bookings/{bookingId}/payment` | Initiate payment | Owner |
| EP-21 | `GET /api/v1/bookings/{bookingId}/payment` | Payment status | Owner · privileged read roles |
| EP-22 | `POST /api/v1/payments/ipn` | Gateway IPN | Public, gateway-authenticated by validation |
| EP-23 | `POST /api/v1/bookings/{bookingId}/cancellation-quotes` | Quote fee and refund | Owner |
| EP-24 | `POST /api/v1/bookings/{bookingId}/cancellations` | Cancel booking or passengers | Owner |
| EP-25 | `GET /api/v1/bookings/{bookingId}/refunds` | List refunds | Owner · privileged read roles |
| EP-26 | `GET /api/v1/support/bookings` | Locate bookings | `SUPPORT` · `OPS_ADMIN` · `FINANCE` · `SYS_ADMIN` · `AUDITOR` |
| EP-27 | `GET /api/v1/support/bookings/{bookingId}` | Full booking view and timeline | Same as EP-26 |
| EP-28 | `GET /api/v1/support/reconciliation-cases` | Exception queue | `SUPPORT` · `OPS_ADMIN` · `FINANCE` · `SYS_ADMIN` |
| EP-29 | `GET /api/v1/support/reconciliation-cases/{caseId}` | Exception detail | Same as EP-28 |
| EP-30 | `POST /api/v1/support/reconciliation-cases/{caseId}/assignment` | Assign an owner | `SUPPORT` · `OPS_ADMIN` 🟡 `Q-13` |
| EP-31 | `POST /api/v1/support/reconciliation-cases/{caseId}/notes` | Append a note | Same as EP-28 |
| EP-32 | `POST /api/v1/support/refunds/{refundId}/approval` | Approve or reject a refund | `FINANCE` 🟡 `Q-13`, `Q-32` |
| EP-33 | `POST /api/v1/support/refunds/{refundId}/process` | Submit a manual refund to the gateway | `FINANCE` 🟡 `Q-13` |
| EP-34 | `POST /api/v1/support/bookings/{bookingId}/cancellations` | Support-initiated corrective cancellation | `SUPPORT` · `OPS_ADMIN` 🟡 `Q-13` |
| EP-35 | `GET /api/v1/admin/stations` | List stations | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-36 | `POST /api/v1/admin/stations` | Create a station | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-37 | `PATCH /api/v1/admin/stations/{code}` | Update or deactivate a station | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-38 | `GET /api/v1/admin/trains` | List trains | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-39 | `POST /api/v1/admin/trains` | Create a train | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-40 | `PATCH /api/v1/admin/trains/{trainId}` | Update a train | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-41 | `GET /api/v1/admin/routes` | List routes | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-42 | `POST /api/v1/admin/routes` | Create a route | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-43 | `PATCH /api/v1/admin/routes/{routeId}` | Update a route | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-44 | `GET /api/v1/admin/schedules` | List schedules | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-45 | `POST /api/v1/admin/schedules` | Create a schedule | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-46 | `PATCH /api/v1/admin/schedules/{scheduleId}` | Update a draft schedule | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-47 | `POST /api/v1/admin/schedules/{scheduleId}/publish` | Publish a schedule | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-48 | `GET /api/v1/admin/runs` | List runs | `OPS_ADMIN` · `SYS_ADMIN` · `FINANCE` |
| EP-49 | `PUT /api/v1/admin/runs/{runId}/composition` | Define coach and seat composition | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-50 | `PUT /api/v1/admin/runs/{runId}/fares` | Define fares | `OPS_ADMIN` · `SYS_ADMIN` 🟡 `D-12` |
| EP-51 | `PUT /api/v1/admin/runs/{runId}/sales` | Open or close sales | `OPS_ADMIN` · `SYS_ADMIN` |
| EP-52 | `POST /api/v1/admin/runs/{runId}/cancellations` | Cancel a run | `OPS_ADMIN` 🟡 `D-13` |
| EP-53 | `GET /api/v1/admin/runs/{runId}/occupancy` | Occupancy per segment | `OPS_ADMIN` · `FINANCE` · `SYS_ADMIN` |
| EP-54 | `GET /api/v1/admin/reports/sales` | Sales and occupancy report | `OPS_ADMIN` · `FINANCE` · `SYS_ADMIN` · `AUDITOR` 🟡 `Q-17` |
| EP-55 | `GET /api/v1/admin/reports/export` | Export a report | Same as EP-54 🟡 `Q-17` |
| EP-56 | `GET /api/v1/admin/audit` | Query the audit trail | `AUDITOR` · `SYS_ADMIN` 🟡 `Q-20` |
| EP-57 | `GET /api/v1/admin/users` | List or search users | `ADMIN` — **implemented** |
| EP-58 | `PATCH /api/v1/admin/users/{userId}` | Update a user's role | `ADMIN` — **implemented** |
| EP-59 | `POST/DELETE /api/v1/admin/users/{userId}/roles` | Grant or revoke individual role codes | `SYS_ADMIN` 🟡 **proposed, not implemented** |

> **Privileged read roles** means `SUPPORT`, `OPS_ADMIN`, `FINANCE`, `SYS_ADMIN`, `AUDITOR`, each under an audit record (`INV-14`, `R-01`).

---

## 4. Canonical resource representations

These shapes are referenced by every endpoint. Field names match `docs/05` so that the contract and the storage model cannot drift silently.

### 4.1 `Station`

| Field | Type | Notes |
| --- | --- | --- |
| `code` | string | Natural key, upper-case, 2–10 characters |
| `name` | string | 1–120 characters |
| `timezone` | string | IANA name, e.g. `Asia/Dhaka` |
| `latitude`, `longitude` | number, nullable | −90…90, −180…180 |
| `status` | `ACTIVE` · `INACTIVE` | Stations are never deleted (`D-04`) |

### 4.2 `JourneyResult` (search item)

| Field | Type | Notes |
| --- | --- | --- |
| `runId` | string | Opaque |
| `train` | `{ code, name, category? }` | |
| `serviceDate` | date | Origin service date |
| `origin` | `{ stopIndex, stationCode, stationName, departureAt, timezone }` | |
| `destination` | `{ stopIndex, stationCode, stationName, arrivalAt, timezone, dayOffset }` | `dayOffset` ≥ 0 (`NFR-504`) |
| `durationMinutes` | integer | ≥ 1 |
| `classes` | array of `ClassAvailability` | Only classes for the requested journey |
| `salesOpen` | boolean | |
| `availabilityAsOf` | instant | Advisory only (`FR-107`) |

`ClassAvailability`:

| Field | Type | Notes |
| --- | --- | --- |
| `classCode` | string | e.g. `SL`, `CC` |
| `className` | string | |
| `seatsAvailable` | integer | ≥ 0, advisory |
| `farePerPassengerMinor` | integer | ≥ 0 |
| `priceForPartyMinor` | integer | = fare × passengers |
| `priceItems` | array of `{ label, amountMinor }` | Itemisation 🟡 `Q-23` |

### 4.3 `Availability`

| Field | Type | Notes |
| --- | --- | --- |
| `runId` | string | |
| `fromStop`, `toStop` | integer | `toStop > fromStop` |
| `segments` | array of integer | `[fromStop … toStop-1]` |
| `salesOpen` | boolean | |
| `classes` | array of `ClassAvailability` | |
| `seats` | array of `SeatAvailability`, nullable | Present only when seat selection is enabled 🟡 `D-15` |
| `availabilityAsOf` | instant | |

`SeatAvailability`: `{ seatId, seatLabel, coachCode, classCode, position, seatType?, isAccessible, state }` where `state` is `FREE` · `HELD` · `BOOKED`. A seat occupied on **any** requested segment is not `FREE` (`FR-203`).

### 4.4 `Hold`

| Field | Type | Notes |
| --- | --- | --- |
| `holdId` | string | |
| `runId` | string | |
| `fromStop`, `toStop` | integer | |
| `classCode` | string | |
| `seats` | array of `{ seatId, seatLabel, coachCode, classCode }` | Assigned by the server |
| `passengerCount` | integer | Equals `seats.length` |
| `state` | `ACTIVE` · `CONSUMED` · `EXPIRED` · `RELEASED` | |
| `expiresAt` | instant | Creation + 10 minutes (`FR-302`); never extended (`FR-308`) |
| `secondsRemaining` | integer | ≥ 0, derived from the server clock |
| `createdAt` | instant | |

### 4.5 `Booking`

| Field | Type | Notes |
| --- | --- | --- |
| `bookingId` | string | Opaque |
| `reference` | string | Human PNR |
| `status` | `DRAFT` · `PENDING_PAYMENT` · `CONFIRMED` · `PAYMENT_CONFLICT` · `PARTIALLY_CANCELLED` · `CANCELLED` · `COMPLETED` · `EXPIRED` · `FAILED` | `DRAFT` is not exposed in v1 |
| `runId` | string | |
| `journey` | `{ fromStop, toStop, origin, destination, serviceDate, departureAt, arrivalAt, dayOffset }` | |
| `classCode` | string | |
| `passengers` | array of `Passenger` | |
| `contact` | `{ email, phone? }` | Masked in privileged reads unless the role needs it |
| `currency` | string | `BDT` |
| `totalAmountMinor` | integer | Snapshot |
| `payment` | `{ status, paymentId?, paidAt? }` | Summary only (`FR-702`) |
| `refund` | `{ status, refundedAmountMinor }` | Summary only |
| `expiresAt` | instant, nullable | Hold deadline while `PENDING_PAYMENT` |
| `createdAt`, `updatedAt` | instant | |
| `confirmedAt`, `cancelledAt` | instant, nullable | |

`Passenger`: `{ passengerId, fullName, ageYears?, dateOfBirth?, passengerType, gender?, seat: { seatId, seatLabel, coachCode } | null, fareMinor, status: CONFIRMED | CANCELLED, ticketNumber? }`.

> `gender` and identity fields are present **only** if `D-28` and `D-29` are approved. `passengerType` values depend on `D-27`.

### 4.6 `Payment`

| Field | Type | Notes |
| --- | --- | --- |
| `paymentId` | string | |
| `bookingId` | string | |
| `provider` | `SSLCOMMERZ` | Fixed for this release (`FR-509`) |
| `mode` | `SANDBOX` | Fixed (ADR-0005) |
| `tranId` | string | ≤ 30 characters |
| `amountMinor` | integer | Server snapshot |
| `currency` | string | `BDT` |
| `status` | `INITIATED` · `PENDING` · `VALIDATED` · `CAPTURED` · `FAILED` · `CANCELLED` · `EXPIRED` | Monotonic (`FR-504`) |
| `gatewayPageUrl` | string, nullable | Present on initiation only |
| `createdAt`, `validatedAt`, `capturedAt` | instant | |

### 4.7 `Refund`

| Field | Type | Notes |
| --- | --- | --- |
| `refundId` | string | |
| `bookingId`, `paymentId` | string | |
| `reconciliationCaseId` | string, nullable | Present for conflict refunds |
| `amountMinor` | integer | > 0 |
| `currency` | string | |
| `status` | `REQUESTED` · `APPROVED` · `PROCESSING` · `COMPLETED` · `FAILED` · `CANCELLED` | `BR-11.8` |
| `manual` | boolean | `true` for conflict refunds (`FR-808`) |
| `reasonCode` | `PASSENGER_CANCELLATION` · `OPERATOR_CANCELLATION` · `HOLD_EXPIRED_SEAT_REASSIGNED` | Extensible |
| `providerRef` | string, nullable | Gateway refund reference |
| `requestedAt`, `completedAt` | instant, nullable | |

### 4.8 `Ticket`

| Field | Type | Notes |
| --- | --- | --- |
| `ticketNumber` | string | Unique |
| `bookingId`, `passengerId` | string | One ticket per passenger (`FR-602`) |
| `status` | `ISSUED` · `VOIDED` · `REISSUED` | |
| `issuedAt` | instant | |
| `journey` | `{ runId, serviceDate, fromStop, toStop, origin, destination, departureAt, coachCode, seatLabel, classCode }` | `FR-603` |
| `verificationCode` | string | Opaque; not a secret key |

### 4.9 `ReconciliationCase`

| Field | Type | Notes |
| --- | --- | --- |
| `caseId` | string | |
| `type` | `PAYMENT_CONFLICT` · `ORPHAN_CAPTURE` · `INTEGRITY_DRIFT` · `REFUND_STUCK` | |
| `reason` | string | e.g. `HOLD_EXPIRED_SEAT_REASSIGNED` |
| `status` | `OPEN` · `IN_REVIEW` · `RESOLVED` · `CLOSED` | |
| `bookingId`, `paymentId`, `refundId` | string, nullable | |
| `assignedTo` | string, nullable | Support user id |
| `slaDueAt` | instant, nullable | |
| `ageSeconds` | integer | Derived |
| `notes` | array of `{ noteId, authorUserId, body, createdAt }` | |
| `createdAt`, `updatedAt`, `resolvedAt` | instant | |

---

## 5. Authentication (Better Auth)

Authentication is **not** implemented by the Express API. Better Auth is mounted in the Next.js application at `/api/auth/*` and owns these capabilities. The installed Better Auth version is authoritative for exact request and response shapes; this document does not duplicate them.

| ID | Capability | Better Auth endpoint (default) | Access | Notes |
| --- | --- | --- | --- | --- |
| EP-01 | Create account | `POST /api/auth/sign-up/email` | Public 🟡 `Q-08` | Creates a `PASSENGER` account. Password policy 🟡 not defined in `docs/02` |
| EP-02 | Sign in | `POST /api/auth/sign-in/email` | Public | Establishes the Better Auth session cookie. Failures are generic to prevent enumeration |
| EP-03 | Sign out | `POST /api/auth/sign-out` | Any authenticated | Revokes the Better Auth session immediately |
| EP-04 | Read session | `GET /api/auth/get-session` | Any authenticated | With the JWT plugin enabled, the response also exposes the `set-auth-jwt` header |
| EP-05 | Request password reset | `POST /api/auth/request-password-reset` | Public 🟡 `Q-08` | Always returns the same success response to prevent enumeration |
| EP-06 | Reset password | `POST /api/auth/reset-password` | Public 🟡 `Q-08` | Consumes a single-use reset token and revokes existing sessions |

### 5.1 JWT issuance and verification

| Aspect | Contract |
| --- | --- |
| Token endpoint | `GET /api/auth/token` → `{ "token": "<jwt>" }`. Requires the Better Auth session cookie |
| Public keys | `GET /api/auth/jwks` → `{ "keys": [...] }` |
| Signing | Asymmetric key pair managed by the Better Auth JWT plugin; default algorithm EdDSA (Ed25519) |
| Claims used by Express | `sub` (user id), `role`, `iss`, `aud`, `iat`, `exp`, `nbf` |
| Verification | Signature selected by the token `kid`; `iss` and `aud` equal the configured Better Auth base URL; `exp` and `nbf` checked with a small clock tolerance |
| Token lifetime | 15 minutes by default; configurable in the plugin |
| Errors | `401 UNAUTHENTICATED` for a missing or malformed token; `401 TOKEN_INVALID` for an invalid, expired, or wrongly scoped token |
| Logging | Tokens are never logged, returned in errors, or placed in URLs |

> **Why the Express API has no auth endpoints.** Better Auth already owns credential verification, social sign-in, session storage, and password recovery. Duplicating them in Express would create two sources of truth and was explicitly rejected in ADR-0004.

---

## 6. Stations

### EP-07 `GET /api/v1/stations`

| Aspect | Contract |
| --- | --- |
| Access | Public |
| Query | `q` (optional, 2–60 characters; matches name and alias per 🟡 `D-05`) · `code` (optional, exact, case-insensitive) · `status` (optional, `ACTIVE` default) · `limit` (1–50, default 10) · `cursor` |
| Success | `200` → `{ items: Station[], page }` |
| Errors | `400 VALIDATION_FAILED` (`q` too short, `status` invalid) · `429` |
| Rules | At least one of `q` or `code` is recommended but not required; results are ordered by `name` |
| Traces | `FR-109`, `D-05` |

### EP-08 `GET /api/v1/stations/{code}`

| Aspect | Contract |
| --- | --- |
| Path | `code` (required, `^[A-Z]{2,10}$`, case-insensitive) |
| Access | Public |
| Success | `200` → `Station` |
| Errors | `400 VALIDATION_FAILED` (malformed code) · `404 RESOURCE_NOT_FOUND` |
| Traces | `FR-1001` |

---

## 7. Search and availability

### EP-09 `GET /api/v1/journeys/search`

**Purpose.** Find runs for an origin, destination, and service date (`FR-101`–`FR-110`).

| Aspect | Contract |
| --- | --- |
| Access | Public |
| Query | `origin` (required, station code) · `destination` (required, station code) · `serviceDate` (required, `YYYY-MM-DD`) · `passengers` (required, integer 1–`maxPassengersPerBooking` 🟡 `Q-24`) · `classCode` (optional, filter) · `sort` (optional: `departureAt.asc` default, `departureAt.desc`, `totalPrice.asc`, `totalPrice.desc`, `duration.asc`) · `limit` (1–50, default 20) · `cursor` |
| Success | `200` → `{ items: JourneyResult[], page, resultStatus, availabilityAsOf, notices[] }` |
| `resultStatus` | `RESULTS` · `NO_SERVICE` (no run operates that date) · `SOLD_OUT` (runs exist, nothing available) — resolves `FR-108`/`Q-22` |
| Errors | `400 VALIDATION_FAILED` with `errors[].code` ∈ `ORIGIN_DESTINATION_SAME` (`FR-102`) · `DATE_IN_PAST` (`FR-103`) · `STATION_UNKNOWN` · `RANGE` · `ENUM` · `422 ADVANCE_WINDOW_EXCEEDED` (`FR-104`, `D-10`) · `429` · `503` |
| Rules | Availability is **advisory** (`FR-107`) and carries `availabilityAsOf`. Search never locks inventory. Empty results are `200`, never `404` |
| Traces | `FR-101`–`FR-110`, `INV-15`, `D-05`, `D-10`, `Q-22`, `Q-23` |

**Example**

```json
{
  "items": [
    {
      "runId": "run_01J8Z4T7K9",
      "train": { "code": "701", "name": "Subarna Express" },
      "serviceDate": "2026-12-02",
      "origin": { "stopIndex": 0, "stationCode": "DHA", "stationName": "Dhaka", "departureAt": "2026-12-02T01:00:00Z", "timezone": "Asia/Dhaka" },
      "destination": { "stopIndex": 3, "stationCode": "CTG", "stationName": "Chattogram", "arrivalAt": "2026-12-02T04:30:00Z", "timezone": "Asia/Dhaka", "dayOffset": 0 },
      "durationMinutes": 210,
      "classes": [
        { "classCode": "CC", "className": "AC Chair", "seatsAvailable": 12, "farePerPassengerMinor": 120000, "priceForPartyMinor": 240000, "priceItems": [ { "label": "Fare", "amountMinor": 240000 } ] }
      ],
      "salesOpen": true,
      "availabilityAsOf": "2026-11-30T09:15:00Z"
    }
  ],
  "page": { "nextCursor": null, "hasMore": false, "limit": 20 },
  "resultStatus": "RESULTS",
  "availabilityAsOf": "2026-11-30T09:15:00Z",
  "notices": []
}
```

### EP-10 `GET /api/v1/journeys/{runId}/availability`

**Purpose.** Per-class availability for a journey, optionally with a seat map (`FR-202`–`FR-207`).

| Aspect | Contract |
| --- | --- |
| Access | Public |
| Path | `runId` (required) |
| Query | `fromStop` (required, integer ≥ 0) · `toStop` (required, integer > `fromStop`, < `stopCount`) · `classCode` (optional) · `includeSeats` (optional boolean, default `false`) 🟡 `D-15` |
| Success | `200` → `Availability` |
| Errors | `400 VALIDATION_FAILED` (`RANGE`: `toStop <= fromStop`, stop out of range) · `404 RESOURCE_NOT_FOUND` · `429` |
| Rules | A seat is `FREE` only if it has no confirmed allocation and no active hold on **every** segment in `[fromStop, toStop)` (`FR-203`). `includeSeats=true` returns `seats`; otherwise `null`. Class-level-only mode (no seat selection) returns classes only 🟡 `D-15` |
| Traces | `FR-202`–`FR-208`, `INV-04`, `D-15`, `D-16` |

---

## 8. Holds

### EP-11 `POST /api/v1/holds`

**Purpose.** Reserve all selected seats for the whole journey for **10 minutes** (`FR-301`–`FR-308`).

| Aspect | Contract |
| --- | --- |
| Access | `PASSENGER` (owner). Guest 🟡 `Q-08` |
| Headers | `Idempotency-Key` required |
| Body | See below |
| Success | `201` → `Hold`; `Location: /api/v1/holds/{holdId}` |
| Errors | `400 VALIDATION_FAILED` · `401` · `403` · `409 SEAT_UNAVAILABLE` (with `meta.affectedSeats`, no partial hold) · `409 HOLD_LIMIT_EXCEEDED` · `409 IDEMPOTENCY_KEY_REUSED` · `409 IDEMPOTENCY_REQUEST_IN_PROGRESS` · `422 SALES_CLOSED` · `429` · `503 SERVICE_UNAVAILABLE` |
| Rules | All seats × all segments are created in one transaction or none (`INV-05`, `INV-12`). `expiresAt` = creation + 600 s, evaluated on the server clock (`FR-302`, `FR-303`). Payment never extends it (`FR-308`). A conflict returns the seats that were lost and never a partial hold (`FR-307`) |
| Traces | `FR-301`–`FR-308`, `INV-05`, `INV-12`, `BR-13.1`–`BR-13.6` |

**Request body**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `runId` | string | ✅ | Must exist and be open for sale |
| `fromStop` | integer | ✅ | ≥ 0, < `toStop` |
| `toStop` | integer | ✅ | > `fromStop`, ≤ `run.stopCount - 1` |
| `classCode` | string | ✅ | Must exist on the run |
| `passengerCount` | integer | ✅ | 1–`maxSeatsPerHold` 🟡 `Q-25` |
| `seatIds` | string[] | 🟡 | Required only when seat selection is enabled (`D-15`); unique; must belong to `runId` and the class. When omitted, the server allocates seats |
| `contiguous` | boolean | — | Default `false`; honoured only if `D-16` approves contiguity |

**Example request**

```json
{
  "runId": "run_01J8Z4T7K9",
  "fromStop": 0,
  "toStop": 3,
  "classCode": "CC",
  "passengerCount": 2,
  "seatIds": ["seat_01J8Z5A1", "seat_01J8Z5A2"]
}
```

**Conflict example**

```json
{
  "type": "https://api.example.com/problems/seat-unavailable",
  "title": "Seat unavailable",
  "status": 409,
  "code": "SEAT_UNAVAILABLE",
  "detail": "Seat seat_01J8Z5A2 is no longer available for this journey.",
  "instance": "/api/v1/holds",
  "requestId": "req_01J8Z4T7K9",
  "errors": [],
  "meta": { "affectedSeats": ["seat_01J8Z5A2"] }
}
```

### EP-12 `GET /api/v1/holds/{holdId}`

| Aspect | Contract |
| --- | --- |
| Access | Owner only |
| Path | `holdId` (required) |
| Success | `200` → `Hold` including `secondsRemaining` |
| Errors | `401` · `403 NOT_OWNER` · `404 RESOURCE_NOT_FOUND` |
| Rules | An `EXPIRED` or `RELEASED` hold is returned with its state; it is not deleted |

### EP-13 `DELETE /api/v1/holds/{holdId}`

| Aspect | Contract |
| --- | --- |
| Access | Owner only |
| Headers | `Authorization: Bearer <jwt>` required |
| Success | `204`. Releasing an already `RELEASED` or `EXPIRED` hold is also `204` (idempotent) |
| Errors | `401` · `403 NOT_OWNER` · `404` · `409 HOLD_ALREADY_CONSUMED` |
| Rules | Release frees exactly the held seats and segments; it never touches another hold's locks |

---

## 9. Bookings

### EP-14 `POST /api/v1/bookings`

**Purpose.** Create a booking for an active hold with passenger details (`FR-401`–`FR-406`, `FR-501`, `FR-502`).

| Aspect | Contract |
| --- | --- |
| Access | `PASSENGER` (owner of the hold). Guest 🟡 `Q-08` |
| Headers | `Idempotency-Key` required |
| Body | See below |
| Success | `201` → `Booking` with `status = PENDING_PAYMENT`, `reference`, `expiresAt`, and the amount breakdown; `Location: /api/v1/bookings/{bookingId}` |
| Errors | `400 VALIDATION_FAILED` · `401` · `403` · `404 RESOURCE_NOT_FOUND` (hold) · `409 HOLD_EXPIRED` · `409 IDEMPOTENCY_KEY_REUSED` · `409 DUPLICATE_BOOKING_SUSPECTED` 🟡 `D-43` · `422 PASSENGER_SEAT_COUNT_MISMATCH` · `422 PAYMENT_AMOUNT_OUT_OF_RANGE` · `429` · `500` |
| Rules | `passengers.length` must equal the hold's seat count (`FR-405`). Each passenger needs `fullName` and either `dateOfBirth` or `ageYears` (`FR-401`). The amount is computed server-side and snapshotted. A successful creation consumes nothing yet — the hold is consumed atomically at confirmation (`FR-305`) |
| Traces | `FR-401`–`FR-406`, `FR-501`, `FR-502`, `INV-09`, `INV-05` |

**Request body**

| Field | Type | Required | Rules |
| --- | --- | --- | --- |
| `holdId` | string | ✅ | Must be `ACTIVE`, owned by the caller, and unexpired |
| `passengers` | array | ✅ | Length 1–`maxPassengersPerBooking` 🟡 `Q-24`; must equal the hold seat count |
| `passengers[].fullName` | string | ✅ | 1–120 characters, trimmed, no control characters |
| `passengers[].ageYears` | integer | 🟡 | 0–120; required unless `dateOfBirth` is supplied |
| `passengers[].dateOfBirth` | date | 🟡 | Not in the future; implies an age of 0–120 |
| `passengers[].passengerType` | enum | ✅ | `ADULT` · `CHILD` · `INFANT` 🟡 `D-27` |
| `passengers[].gender` | enum | 🟡 | `M` · `F` · `O`; accepted only if `D-28` is approved |
| `passengers[].idNumber` | string | 🟡 | Accepted only if `D-29` is approved; never echoed in full |
| `contact.email` | string | ✅ | Valid email, ≤ 254 characters |
| `contact.phone` | string | — | E.164 recommended |

**Example request**

```json
{
  "holdId": "hold_01J8Z5B7Q2",
  "passengers": [
    { "fullName": "Ayesha Rahman", "ageYears": 31, "passengerType": "ADULT" },
    { "fullName": "Rahim Uddin", "ageYears": 34, "passengerType": "ADULT" }
  ],
  "contact": { "email": "ayesha@example.com", "phone": "+8801700000000" }
}
```

### EP-15 `GET /api/v1/bookings`

| Aspect | Contract |
| --- | --- |
| Access | Owner. Returns only the caller's bookings (`R-01`) |
| Query | `status` (optional, repeatable) · `serviceDateFrom`, `serviceDateTo` (optional) · `sort` (`createdAt.desc` default, `serviceDate.asc`) · `limit` (1–100, default 20) · `cursor` |
| Success | `200` → `{ items: Booking[], page }` |
| Errors | `400 VALIDATION_FAILED` · `401` · `429` |
| Rules | Bookings in `PAYMENT_CONFLICT` are included with a user-facing explanation and no action links |

### EP-16 `GET /api/v1/bookings/{bookingId}`

| Aspect | Contract |
| --- | --- |
| Access | Owner, or a privileged read role under audit |
| Path | `bookingId` (required) |
| Success | `200` → `Booking` (`FR-702`: status, journey, passengers, seats, payment state, refund state) |
| Errors | `401` · `403 NOT_OWNER` · `404 RESOURCE_NOT_FOUND` |
| Rules | Privileged reads produce an audit record (`INV-14`). Contact details are masked for roles that do not need them |

### EP-17 `GET /api/v1/bookings/by-reference`

**Purpose.** Retrieve a booking without an account (`FR-701`). 🟡 Exists only if guest access is approved (`Q-08`).

| Aspect | Contract |
| --- | --- |
| Access | Public with a verification factor. Rate limited |
| Query | `reference` (required, `^[A-Z0-9]{8,12}$`) · `verification` (required 🟡 `Q-28`: contact email or one-time code — **undecided**) |
| Success | `200` → `Booking` with masked contact details |
| Errors | `400 VALIDATION_FAILED` · `404 RESOURCE_NOT_FOUND` — identical for unknown reference and failed verification · `429 RATE_LIMITED` |
| Rules | No user enumeration and no booking enumeration. The response never includes another passenger's identity data beyond what the booking already contains |
| Traces | `FR-701`, `Q-08`, `Q-28`, `Q-29`, `NFR-307` |

> **Routing note.** `/bookings/by-reference` must be matched before `/bookings/{bookingId}`.

### EP-18 `PATCH /api/v1/bookings/{bookingId}`

**Purpose.** Documented refusal: post-booking changes are **not supported** unless `D-25` approves them (`FR-707`).

| Aspect | Contract |
| --- | --- |
| Access | Owner |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | Any subset of `{ serviceDate, classCode, passengerIds }` |
| Success | None in this release |
| Errors | `422 CHANGES_UNSUPPORTED` with `detail` explaining the approved alternative (cancel and rebook) · `401` · `403` · `404` |
| Rules | If `D-25` later approves changes, this endpoint is replaced by an explicit change workflow with its own transaction and idempotency key |
| Traces | `FR-707`, `D-25` |

### EP-19 `GET /api/v1/bookings/{bookingId}/tickets`

| Aspect | Contract |
| --- | --- |
| Access | Owner or privileged read role |
| Success | `200` → `{ items: Ticket[], page }`; empty `items` when the booking is not confirmed |
| Errors | `401` · `403 NOT_OWNER` · `404` |
| Rules | Exactly one `ISSUED` ticket per confirmed passenger (`FR-602`). `VOIDED` tickets remain visible for audit |

---

## 10. Payments

### EP-20 `POST /api/v1/bookings/{bookingId}/payment`

**Purpose.** Create a payment intent and return the gateway redirect URL (`FR-509`, `FR-510`, ADR-0005).

| Aspect | Contract |
| --- | --- |
| Access | Owner of the booking |
| Headers | `Idempotency-Key` required |
| Body | Empty object `{}`. Amount, currency, and callback URLs are **server-side only**; a client-supplied amount is ignored and rejected if present |
| Success | `201` → `{ paymentId, bookingId, tranId, amountMinor, currency, status: "INITIATED", gatewayPageUrl, expiresAt, createdAt }` |
| Errors | `401` · `403 NOT_OWNER` · `404` · `409 HOLD_EXPIRED` (re-select seats; the hold is never extended) · `409 BOOKING_STATE_CONFLICT` · `409 PAYMENT_CONFLICT` · `409 PAYMENT_ATTEMPT_EXISTS` · `409 IDEMPOTENCY_KEY_REUSED` · `422 PAYMENT_AMOUNT_OUT_OF_RANGE` · `502 GATEWAY_ERROR` · `503 GATEWAY_UNAVAILABLE` |
| Rules | Only one live attempt per booking. `tranId` is unique and ≤ 30 characters. The amount is the booking snapshot; a mismatch with the gateway is an alert, never a silent confirmation. `expiresAt` equals the hold expiry and is **not** extended (`FR-308`) |
| Traces | `FR-501`–`FR-510`, `INV-09`, `INV-10`, `D-35`, ADR-0005 |

### EP-21 `GET /api/v1/bookings/{bookingId}/payment`

| Aspect | Contract |
| --- | --- |
| Access | Owner or privileged read role |
| Success | `200` → `Payment` (latest attempt) |
| Errors | `401` · `403 NOT_OWNER` · `404 RESOURCE_NOT_FOUND` · `404 NO_PAYMENT_ATTEMPT` |
| Rules | Read-only projection of server state. A browser return from the gateway never confirms anything; the client polls this endpoint (`FR-510`) |
| Traces | `FR-508`, `FR-510` |

### EP-22 `POST /api/v1/payments/ipn`

**Purpose.** Receive the SSLCOMMERZ IPN, validate it server-side, and drive confirmation (`FR-503`, `FR-504`, `FR-510`).

| Aspect | Contract |
| --- | --- |
| Access | Public network endpoint. **No authentication, no idempotency header.** Authenticity comes from server-side validation, never from the payload |
| Body | `application/x-www-form-urlencoded` gateway fields: `tran_id`, `val_id`, `amount`, `currency`, `status`, `bank_tran_id`, `risk_level`, and others |
| Success | `200` → `{ "received": true }` once the notification is durably recorded. Returned even when the transaction is unknown or invalid, so the gateway does not retry indefinitely; the anomaly is logged and alerted |
| Errors | `400 MALFORMED_REQUEST` only when the body cannot be parsed at all |
| Rules | Deduplicate by provider event id (`INV-10`). Validate via the gateway Validation API before any state change (`FR-510`). Compare `tran_id`, amount, and currency with the stored intent. Transitions are monotonic (`FR-504`). If the seat was reassigned, the booking becomes `PAYMENT_CONFLICT`, a reconciliation case is opened, and a **manual** refund obligation is recorded (`FR-506`, `FR-309`, ADR-0015). Never issues a ticket without validation |
| Traces | `FR-503`, `FR-504`, `FR-506`, `FR-510`, `INV-08`, `INV-10`, `INV-13` |

> **Redirect callbacks are not API endpoints.** The gateway's success, fail, and cancel URLs point at the frontend and are UX-only (ADR-0005). They must be short and stable (≤ 255 characters) and are configured server-side.

---

## 11. Cancellations and refunds (user-facing)

### EP-23 `POST /api/v1/bookings/{bookingId}/cancellation-quotes`

**Purpose.** Show the applicable fee and resulting refund before committing (`FR-706`).

| Aspect | Contract |
| --- | --- |
| Access | Owner |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | `{ "passengerIds": ["..."] }` — omit or send `[]` for the whole booking |
| Success | `200` → `{ quoteId, bookingId, passengerIds, currency, paidAmountMinor, feeMinor, refundMinor, cancellable, reason?, cutOffAt, validUntil }` |
| Errors | `401` · `403 NOT_OWNER` · `404` · `409 BOOKING_STATE_CONFLICT` · `422 PARTIAL_CANCELLATION_UNSUPPORTED` 🟡 `D-38` |
| Rules | A non-cancellable booking returns `200` with `cancellable: false` and `reason` (e.g. `CUTOFF_PASSED`) so the UI can explain it; only the execution endpoint fails with `422`. Fee comes from configured policy, never from code (`BR-11.5`). `refundMinor = max(0, paid − fee)` (`FR-802`). Rounding 🟡 `D-40` |
| Traces | `FR-706`, `FR-802`, `BR-11.2`, `BR-11.5`, `D-37`, `D-39`, `D-40` |

### EP-24 `POST /api/v1/bookings/{bookingId}/cancellations`

**Purpose.** Cancel the booking or selected passengers, release exactly their segments, and create the refund (`FR-703`–`FR-708`, `FR-801`).

| Aspect | Contract |
| --- | --- |
| Access | Owner |
| Headers | `Idempotency-Key` required |
| Body | `passengerIds` (optional array; empty = whole booking) · `reason` (optional, ≤ 200 characters) · `expectedRefundMinor` (optional 🟡, guards against a changed fee since the quote) |
| Success | `201` → `{ bookingId, bookingStatus, cancelledPassengerIds, releasedSegments, refund: Refund, feeMinor, refundMinor }` |
| Errors | `401` · `403 NOT_OWNER` · `404` · `409 BOOKING_STATE_CONFLICT` (terminal or unpaid) · `409 QUOTE_STALE` · `409 IDEMPOTENCY_KEY_REUSED` · `409 REFUND_AMOUNT_EXCEEDS_CAPTURED` · `422 CANCELLATION_NOT_ALLOWED` (cut-off, `FR-708`) · `422 PARTIAL_CANCELLATION_UNSUPPORTED` 🟡 `D-38` · `429` |
| Rules | Releases exactly the cancelled passengers' seats on exactly their segments (`FR-705`, `BR-11.3`). Creates one refund record idempotently (`FR-801`, `FR-807`). Total refunded never exceeds captured (`FR-804`, `INV-11`). Whole-booking cancellation moves `CONFIRMED → CANCELLED`; partial moves to `PARTIALLY_CANCELLED` (`INV-07`). Terminal states reject further cancellation |
| Traces | `FR-703`–`FR-708`, `FR-801`, `FR-804`, `FR-807`, `INV-07`, `INV-11` |

### EP-25 `GET /api/v1/bookings/{bookingId}/refunds`

| Aspect | Contract |
| --- | --- |
| Access | Owner or privileged read role |
| Success | `200` → `{ items: Refund[], page }` |
| Errors | `401` · `403 NOT_OWNER` · `404` |
| Rules | Refund status is visible to the user and to support (`FR-805`). A refund is never shown as `COMPLETED` before the gateway confirms it (`BR-11.8`) |
| Traces | `FR-805`, `FR-803` |

---

## 12. Support

### EP-26 `GET /api/v1/support/bookings`

| Aspect | Contract |
| --- | --- |
| Access | `SUPPORT`, `OPS_ADMIN`, `FINANCE`, `SYS_ADMIN`, `AUDITOR` |
| Query | At least **one** identifier: `reference` · `email` · `phone` · `passengerName` · `paymentTranId` · `runId` · plus optional `status`, `serviceDate`, `limit` (1–50, default 20), `cursor` |
| Success | `200` → `{ items: Booking[], page }` |
| Errors | `400 IDENTIFIER_REQUIRED` · `400 VALIDATION_FAILED` · `401` · `403` · `429` |
| Rules | A search with no identifier is refused to prevent full-collection scans. Every lookup is audited (`FR-1101`, `INV-14`). Secondary identifiers 🟡 `Q-29` |
| Traces | `FR-1101`, `Q-29`, `R-01` |

### EP-27 `GET /api/v1/support/bookings/{bookingId}`

| Aspect | Contract |
| --- | --- |
| Access | Same as EP-26 |
| Success | `200` → `{ booking: Booking, hold: Hold\|null, payments: Payment[], refunds: Refund[], tickets: Ticket[], timeline: TimelineEntry[], reconciliationCases: ReconciliationCase[] }` |
| Errors | `401` · `403` · `404` |
| Rules | Read-only. `timeline` merges booking, payment, refund, ticket, and reconciliation events in server-time order (`FR-1102`). The read is audited |
| Traces | `FR-1102`, `INV-14` |

`TimelineEntry`: `{ at, type, actorType, actorUserId?, summary, entityType, entityId }`.

### EP-28 `GET /api/v1/support/reconciliation-cases`

| Aspect | Contract |
| --- | --- |
| Access | `SUPPORT`, `OPS_ADMIN`, `FINANCE`, `SYS_ADMIN` |
| Query | `status` (repeatable) · `type` (repeatable) · `assignedTo` · `slaBreached` (boolean) · `createdFrom`, `createdTo` · `limit` (1–100, default 20) · `cursor` |
| Success | `200` → `{ items: ReconciliationCase[], page }` |
| Errors | `400` · `401` · `403` |
| Rules | Default order is `slaDueAt.asc`, then `createdAt.asc`. `ageSeconds` and `slaDueAt` expose the obligation's age and owner (`FR-310`, `INV-13`) |
| Traces | `FR-309`, `FR-310`, `INV-13` |

### EP-29 `GET /api/v1/support/reconciliation-cases/{caseId}`

| Aspect | Contract |
| --- | --- |
| Access | Same as EP-28 |
| Success | `200` → `ReconciliationCase` including linked booking, payment, and refund summaries |
| Errors | `401` · `403` · `404` |

### EP-30 `POST /api/v1/support/reconciliation-cases/{caseId}/assignment`

| Aspect | Contract |
| --- | --- |
| Access | `SUPPORT`, `OPS_ADMIN` 🟡 `Q-13` |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | `{ "assigneeUserId": "..." }` |
| Success | `200` → `ReconciliationCase` |
| Errors | `400` · `401` · `403` · `404` · `409 CASE_NOT_OPEN` |
| Rules | Assignment is audited (`INV-14`). Reassigning to the same user is idempotent |
| Traces | `FR-310`, `INV-14`, `Q-13` |

### EP-31 `POST /api/v1/support/reconciliation-cases/{caseId}/notes`

| Aspect | Contract |
| --- | --- |
| Access | Same as EP-28 |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | `{ "body": "..." }` — 1–2000 characters |
| Success | `201` → the created note `{ noteId, authorUserId, body, createdAt }` |
| Errors | `400` · `401` · `403` · `404` · `409 CASE_NOT_OPEN` |
| Rules | Notes are append-only and audited |

### EP-32 `POST /api/v1/support/refunds/{refundId}/approval`

**Purpose.** Move a refund from `REQUESTED` to `APPROVED` or `CANCELLED` (`BR-11.8`). 🟡 Who may approve is undecided (`Q-13`, `Q-32`).

| Aspect | Contract |
| --- | --- |
| Access | `FINANCE` 🟡 |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | `{ "decision": "APPROVED" \| "REJECTED", "remark": "..." }` (remark ≤ 500 characters, required for `REJECTED`) |
| Success | `200` → `Refund` |
| Errors | `400` · `401` · `403` · `404` · `409 REFUND_STATE_INVALID` |
| Rules | Separation of duties may forbid the same user approving and processing (`R-03`, `Q-32`) |

### EP-33 `POST /api/v1/support/refunds/{refundId}/process`

**Purpose.** Submit a **manual** refund to SSLCOMMERZ for a conflict or approved refund (`FR-808`, `FR-809`).

| Aspect | Contract |
| --- | --- |
| Access | `FINANCE` 🟡 `Q-13` |
| Headers | `Idempotency-Key` required |
| Body | `{ "remark": "..." }` — 1–100 characters (gateway field). Amount is taken from the refund record, never from the client |
| Success | `202` → `{ refundId, status: "PROCESSING", providerRef, submittedAt }` |
| Errors | `401` · `403` · `404` · `409 REFUND_STATE_INVALID` · `409 REFUND_AMOUNT_EXCEEDS_CAPTURED` · `409 IDEMPOTENCY_KEY_REUSED` · `502 GATEWAY_ERROR` · `503 GATEWAY_UNAVAILABLE` |
| Rules | `refundTransId` is generated server-side and unique (`FR-807`). `bank_tran_id` comes from the captured payment; a missing value is a `409 REFUND_STATE_INVALID`. Never marked complete without gateway confirmation (`FR-803`). The actor, amount, provider reference, and completion time are recorded against the case (`FR-809`, `INV-14`) |
| Traces | `FR-808`, `FR-809`, `INV-11`, `INV-14`, `D-36` |

### EP-34 `POST /api/v1/support/bookings/{bookingId}/cancellations`

**Purpose.** Support-initiated corrective cancellation. 🟡 Permitted actions are undecided (`Q-13`, `FR-1103`).

| Aspect | Contract |
| --- | --- |
| Access | `SUPPORT`, `OPS_ADMIN` 🟡 |
| Headers | `Idempotency-Key` required |
| Body | Same as EP-24 plus `reason` **required** (1–500 characters) |
| Success | `201` → same result shape as EP-24, with `actorUserId` recorded |
| Errors | `401` · `403` · `404` · `409 BOOKING_STATE_CONFLICT` · `422 CANCELLATION_NOT_ALLOWED` · `429` |
| Rules | Produces an audit record (`FR-1103`, `INV-14`). Cannot violate `INV-06`, `INV-08`, or `INV-11` (`FR-1104`). Fee waiver authority 🟡 `Q-13` |

---

## 13. Administration

All administration endpoints require a Bearer token and the stated role, and produce an audit record (`FR-1201`, `INV-14`).

### EP-35 `GET /api/v1/admin/stations`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN` |
| Query | `q` · `status` · `limit` (1–100, default 20) · `cursor` |
| Success | `200` → `{ items: Station[], page }` |
| Errors | `400` · `401` · `403` |

### EP-36 `POST /api/v1/admin/stations`

| Aspect | Contract |
| --- | --- |
| Body | `code` (required, `^[A-Z]{2,10}$`, immutable once used) · `name` (required, 1–120) · `timezone` (required, valid IANA) · `latitude` (−90…90) · `longitude` (−180…180) |
| Success | `201` → `Station`; `Location: /api/v1/stations/{code}` |
| Errors | `400 VALIDATION_FAILED` (`TIMEZONE_INVALID`, `LENGTH`, `RANGE`, `FORMAT`) · `401` · `403` · `409 RESOURCE_EXISTS` |
| Rules | `code` is the natural key. Creation is audited |

### EP-37 `PATCH /api/v1/admin/stations/{code}`

| Aspect | Contract |
| --- | --- |
| Body | `name` · `timezone` · `latitude` · `longitude` · `status` (`ACTIVE` or `INACTIVE`) |
| Success | `200` → `Station` |
| Errors | `400` · `401` · `403` · `404` · `409 RESOURCE_EXISTS` (if a code change is attempted) |
| Rules | **No delete.** Deactivation never removes a referenced station (`FR-1001`, `D-04`). An inactive station cannot be added to a new route or schedule (`422 STATION_INACTIVE`) |

### EP-38 `GET /api/v1/admin/trains`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN` |
| Query | `q` · `status` · `limit` · `cursor` |
| Success | `200` → `{ items: Train[], page }` |
| Errors | `400` · `401` · `403` |

`Train`: `{ trainId, code, name, category?, status }`.

### EP-39 `POST /api/v1/admin/trains`

| Aspect | Contract |
| --- | --- |
| Body | `code` (required, unique, 1–20) · `name` (required, 1–120) · `category` (optional 🟡) |
| Success | `201` → `Train` |
| Errors | `400` · `401` · `403` · `409 RESOURCE_EXISTS` |
| Traces | `FR-1002` |

### EP-40 `PATCH /api/v1/admin/trains/{trainId}`

| Aspect | Contract |
| --- | --- |
| Body | `name` · `category` · `status` (`ACTIVE` or `INACTIVE`) |
| Success | `200` → `Train` |
| Errors | `400` · `401` · `403` · `404` |

### EP-41 `GET /api/v1/admin/routes`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN` |
| Query | `q` · `status` · `limit` · `cursor` |
| Success | `200` → `{ items: Route[], page }` |
| Errors | `400` · `401` · `403` |

`Route`: `{ routeId, code, name, direction?, stops: [{ stopIndex, stationId, distanceKm }], status }`.

### EP-42 `POST /api/v1/admin/routes`

| Aspect | Contract |
| --- | --- |
| Body | `code` (required, unique) · `name` (required) · `direction` (optional: `UP` or `DOWN`) · `stops` (required, ≥ 2) |
| `stops[]` | `stopIndex` (required, contiguous from 0) · `stationId` (required, active) · `distanceKm` (required, ≥ 0, non-decreasing) |
| Success | `201` → `Route` |
| Errors | `400 VALIDATION_FAILED` (`NON_CONTIGUOUS`, `DUPLICATE_VALUE`, `RANGE`) · `401` · `403` · `409 RESOURCE_EXISTS` · `422 STATION_INACTIVE` |
| Rules | Duplicate stations are rejected unless `D-06` approves loops (`FR-1003`, `D-06`). Distance monotonicity is validated server-side |
| Traces | `FR-1003`, `D-06` |

### EP-43 `PATCH /api/v1/admin/routes/{routeId}`

| Aspect | Contract |
| --- | --- |
| Body | `name` · `direction` · `stops` (full replacement) · `status` |
| Success | `200` → `Route` |
| Errors | `400` · `401` · `403` · `404` · `409 ROUTE_IN_USE` (a published schedule references it) · `422 STATION_INACTIVE` |
| Rules | Structural changes to a route with live bookings are blocked (`FR-1010`, `D-09`) |

### EP-44 `GET /api/v1/admin/schedules`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN` |
| Query | `trainId` · `routeId` · `status` · `validFrom`, `validTo` · `limit` · `cursor` |
| Success | `200` → `{ items: Schedule[], page }` |
| Errors | `400` · `401` · `403` |

`Schedule`: `{ scheduleId, trainId, routeId, validFrom, validTo, operatingDays, stops, status, publishedAt? }`.

### EP-45 `POST /api/v1/admin/schedules`

| Aspect | Contract |
| --- | --- |
| Body | `trainId` (required) · `routeId` (required) · `validFrom`, `validTo` (required, `validTo ≥ validFrom`) · `operatingDays` (required, 1–7 unique integers 0–6, Monday = 0) · `stops` (required, ≥ 2) |
| `stops[]` | `stopIndex` (contiguous from 0) · `stationId` (must match the route) · `arrivalTime`, `departureTime` (`HH:mm`, null at origin/terminus) · `dayOffset` (≥ 0, non-decreasing) · `haltMinutes` (≥ 0) |
| Success | `201` → `Schedule` with `status = DRAFT` |
| Errors | `400 VALIDATION_FAILED` (`INVALID_TIME`, `NON_CONTIGUOUS`, `RANGE`, `DUPLICATE_VALUE`) · `401` · `403` · `404` · `422 STOP_SET_MISMATCH` |
| Rules | Stop times must be internally consistent (departure after arrival; day offsets consistent with the clock). 🟡 `D-08` governs the operating-day representation |
| Traces | `FR-1004`, `D-08`, `D-09` |

### EP-46 `PATCH /api/v1/admin/schedules/{scheduleId}`

| Aspect | Contract |
| --- | --- |
| Body | Any editable field of EP-45 |
| Success | `200` → `Schedule` |
| Errors | `400` · `401` · `403` · `404` · `409` (published schedule with live runs) · `422 STOP_SET_MISMATCH` |
| Rules | Editing a published schedule that already has runs is blocked or migrated under an explicit policy (`FR-1010`, `D-09`) |

### EP-47 `POST /api/v1/admin/schedules/{scheduleId}/publish`

| Aspect | Contract |
| --- | --- |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | None |
| Success | `200` → `Schedule` with `status = PUBLISHED` |
| Errors | `401` · `403` · `404` · `409 SCHEDULE_OVERLAP` (overlapping validity for the same train, `FR-1012`) · `422 STOP_SET_MISMATCH` |
| Rules | Publishing is the point at which runs become materialisable (`FR-1005`). Re-publishing an already published schedule is idempotent |
| Traces | `FR-1012`, `D-09` |

### EP-48 `GET /api/v1/admin/runs`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN`, `FINANCE` |
| Query | `scheduleId` · `serviceDateFrom`, `serviceDateTo` · `status` · `limit` (1–100, default 20) · `cursor` |
| Success | `200` → `{ items: Run[], page }` |
| Errors | `400` · `401` · `403` |

`Run`: `{ runId, scheduleId, serviceDate, stopCount, status, salesOpenAt?, salesCloseAt?, coachCount, seatCount }`.

> **Not exposed.** Materialisation (creating runs from a schedule) is described as automatic in `FR-1005`; no admin trigger endpoint is specified. See §18.

### EP-49 `PUT /api/v1/admin/runs/{runId}/composition`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN` |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | `coaches` (required, ≥ 1): `code` (required, unique within the run) · `classCode` (required) · `position` (required, ≥ 0) · `seats` (required, ≥ 1): `seatNumber` (required, unique within the coach) · `position` (required) · `seatType` (optional 🟡 `D-17`) · `isAccessible` (boolean, default `false`) |
| Success | `200` → `Run` composition summary |
| Errors | `400 VALIDATION_FAILED` (`DUPLICATE_VALUE`, `RANGE`) · `401` · `403` · `404` · `409 IMMUTABLE_COMPOSITION` · `409 CAPACITY_BELOW_OCCUPANCY` |
| Rules | Composition is immutable once sales open (`D-14`, `FR-1010`). A reduction below confirmed occupancy is refused (`FR-1009`, `INV-06`). Seat identifiers must remain stable for the life of the run |
| Traces | `FR-1006`, `FR-1009`, `INV-06`, `D-14`, `D-17` |

### EP-50 `PUT /api/v1/admin/runs/{runId}/fares`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN` 🟡 `D-12` |
| Body | `currency` (required, `BDT`) · `fares` (required array): `classCode` · `fromStop` · `toStop` · `amountMinor` (≥ 0) |
| Success | `200` → `{ runId, currency, fares: [...] }` (upsert, idempotent) |
| Errors | `400 VALIDATION_FAILED` (`RANGE`, `ENUM`) · `401` · `403` · `404` · `409 BOOKING_STATE_CONFLICT` (sales already open 🟡) |
| Rules | Fare model is undecided (`D-12`); this shape supports a per-segment matrix. Changing fares after sales open is refused 🟡 proposed |
| Traces | `FR-1007`, `D-12` |

### EP-51 `PUT /api/v1/admin/runs/{runId}/sales`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `SYS_ADMIN` |
| Headers | `Authorization: Bearer <jwt>` required |
| Body | `{ "state": "OPEN" \| "CLOSED", "opensAt": "...", "closesAt": "..." }` |
| Success | `200` → `Run` |
| Errors | `400` · `401` · `403` · `404` · `409 BOOKING_STATE_CONFLICT` (invalid transition) · `422` (composition or fares missing 🟡) |
| Rules | Idempotent by state: setting the current state returns `200` unchanged. `FR-1008` |
| Traces | `FR-1008` |

### EP-52 `POST /api/v1/admin/runs/{runId}/cancellations`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN` 🟡 `D-13` |
| Headers | `Idempotency-Key` required |
| Body | `{ "reason": "..." }` — required, 1–500 characters |
| Success | `201` → `{ runId, status: "CANCELLED", affectedBookings, refundReasonCode: "OPERATOR_CANCELLATION" }` |
| Errors | `401` · `403` · `404` · `409 IDEMPOTENCY_KEY_REUSED` · `422 RUN_NOT_CANCELLABLE` |
| Rules | Triggers the operator-cancellation refund path with a distinct reason code (`FR-1011`, `FR-806`, `BR-11.10`). The fee policy for operator cancellation is undecided 🟡 `D-13`; the contract returns the reason code, not a fee |
| Traces | `FR-1011`, `FR-806`, `D-13` |

### EP-53 `GET /api/v1/admin/runs/{runId}/occupancy`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `FINANCE`, `SYS_ADMIN` |
| Success | `200` → `{ runId, serviceDate, stopCount, segments: [{ segmentIndex, seatsSold, seatsHeld, seatsFree }], classes: [{ classCode, seatsSold, seatsHeld, seatsFree }] }` |
| Errors | `401` · `403` · `404` |
| Rules | Read-only projection. `seatsSold` counts confirmed allocations only; `seatsHeld` counts active holds. Never used to mutate inventory |

---

## 14. Reports and audit

### EP-54 `GET /api/v1/admin/reports/sales`

| Aspect | Contract |
| --- | --- |
| Access | `OPS_ADMIN`, `FINANCE`, `SYS_ADMIN`, `AUDITOR` 🟡 `Q-17` |
| Query | `runId` (optional) · `serviceDateFrom`, `serviceDateTo` (required) · `groupBy` (`run` default, `serviceDate`, `class`) · `limit` · `cursor` |
| Success | `200` → `{ items: [{ key, serviceDate, runId?, classCode?, bookingsCount, seatsSold, grossRevenueMinor, refundedMinor, netRevenueMinor, currency }], page, totals }` |
| Errors | `400` · `401` · `403` · `429` |
| Rules | Reporting scope and metric definitions 🟡 `Q-17`. Revenue is derived from captured payments, never from booking totals alone |
| Traces | `FR-1203`, `Q-17` |

### EP-55 `GET /api/v1/admin/reports/export`

| Aspect | Contract |
| --- | --- |
| Access | Same as EP-54 🟡 `Q-17` |
| Query | Same filters as EP-54 plus `format` (`csv` or `json` 🟡) |
| Success | `200` with `text/csv` (or `application/json`) and `Content-Disposition: attachment` |
| Errors | `400` · `401` · `403` · `429` |
| Rules | Export format and column set are undecided (`Q-17`). Large exports may be capped or asynchronous 🟡 |

### EP-56 `GET /api/v1/admin/audit`

| Aspect | Contract |
| --- | --- |
| Access | `AUDITOR`, `SYS_ADMIN` 🟡 `Q-20` (support/ops read access undecided) |
| Query | `entityType` · `entityId` · `actorUserId` · `action` · `from`, `to` · `limit` (1–100, default 50) · `cursor` |
| Success | `200` → `{ items: AuditEntry[], page }` |
| Errors | `400` · `401` · `403` |
| Rules | Records are immutable (`FR-1202`). The endpoint is read-only; there is no mutation path. Retention 🟡 `Q-14`, `Q-30` |

`AuditEntry`: `{ auditId, at, actorUserId?, actorRole?, action, entityType, entityId, requestId?, before?, after? }` — `before`/`after` are redacted for personal and payment data.

---

## 15. Users and roles (implemented)

> **Status.** Admin User Management is implemented in the Express API behind JWT verification. The Next.js API routes that previously performed these operations have been removed. The implemented role values are `PASSENGER`, `OPERATOR`, and `ADMIN`. The broader role matrix in `docs/02` remains proposed.
>
> **Audit status.** The audit module is not implemented yet, so these endpoints do not currently write audit records. Adding the audit record is required before the administration module is considered complete (`R-04`, `INV-14`).

### EP-57 `GET /api/v1/admin/users`

| Aspect | Contract |
| --- | --- |
| Access | `ADMIN` |
| Headers | `Authorization: Bearer <jwt>` |
| Query | `query` (optional, ≤100 characters; case-insensitive match on name or email) |
| Success | `200` → `{ users: AdminUser[], truncated: boolean }`. At most 200 users are returned; `truncated` is `true` when more exist |
| Errors | `401 UNAUTHENTICATED` · `401 TOKEN_INVALID` · `403 FORBIDDEN` · `500` |
| Rules | The projection returns only `id`, `name`, `email`, `image`, `role`, and `createdAt`; authentication fields are never returned. Results are sorted by `createdAt` descending, then `_id` descending. Responses are `no-store` |

`AdminUser`: `{ id, name, email, image: string | null, role: "PASSENGER" | "OPERATOR" | "ADMIN", createdAt: string | null }`

### EP-58 `PATCH /api/v1/admin/users/{userId}`

| Aspect | Contract |
| --- | --- |
| Access | `ADMIN` |
| Headers | `Authorization: Bearer <jwt>` · `Content-Type: application/json` |
| Path | `userId` (24-hex ObjectId) |
| Body | `{ "role": "PASSENGER" | "OPERATOR" | "ADMIN" }` |
| Success | `200` → `{ user: AdminUser }` |
| Errors | `400 VALIDATION_FAILED` · `401 UNAUTHENTICATED` · `401 TOKEN_INVALID` · `403 FORBIDDEN` · `403 SELF_ROLE_CHANGE_FORBIDDEN` · `404 RESOURCE_NOT_FOUND` · `409 LAST_ADMIN_REQUIRED` · `500` |
| Rules | The actor cannot change their own role. Removing the last administrator is rejected. The last-admin check and the update run in one transaction, serialised by a guard document so concurrent requests cannot both remove the final administrators. Role changes are not yet audited (see status note) |

### EP-59 (proposed, not implemented)

A future role-grant/revoke API (`POST/DELETE /api/v1/admin/users/{userId}/roles`) remains **proposed**. It is not implemented and must not be wired until the broader role matrix is approved.

---

## 16. OpenAPI mapping

| Document section | OpenAPI tag | Notes |
| --- | --- | --- |
| §5 Authentication | — (outside this OpenAPI document) | Better Auth endpoints are documented here for context; they are not part of the Express `/api/v1` contract |
| §6 Stations | `Stations` | Public reads plus admin writes are split across tags |
| §7 Search and availability | `Search` | `resultStatus` models `FR-108` |
| §8 Holds | `Holds` | Idempotency header on create |
| §9 Bookings | `Bookings` | Includes the documented refusal `PATCH` |
| §10 Payments | `Payments` | IPN uses `application/x-www-form-urlencoded` |
| §11 Cancellations and refunds | `Bookings`, `Refunds` | Quote then execute; cancellation acts on a booking, so it shares the `Bookings` tag |
| §12 Support | `Support` | Case queue, notes, assignment, manual refunds |
| §13 Administration | `Admin` | Catalogue, composition, fares, sales, run cancellation |
| §14 Reports and audit | `Reports`, `Audit` | Provisional shapes 🟡 `Q-17` |
| §15 Users and roles | `Users` | EP-57 and EP-58 are implemented; EP-59 is proposed |

**Specification metadata.** `openapi.yaml` is OpenAPI **3.1.0**, uses a relative server (`/`), and declares every path with the full `/api/v1` prefix so that it matches this document literally. Every operation also declares the shared `500 InternalError` response; the per-endpoint tables below omit it for brevity, since an unexpected defect can occur anywhere (§2.3). Better Auth endpoints are intentionally excluded because they are served by the Next.js application, not the Express API.

---

## 17. Consolidated validation rules

### 17.1 Global rules

| Rule | Applies to |
| --- | --- |
| Unknown request fields are rejected (`400 VALIDATION_FAILED`, `errors[].code = UNKNOWN_FIELD`) | All request bodies |
| Strings are trimmed; empty-after-trim is treated as missing | All strings |
| Control characters are rejected in names, references, and free text | All strings |
| `limit` outside 1–100 → `400` | All collections |
| `cursor` is opaque; an invalid cursor → `400 VALIDATION_FAILED` | All collections |
| Enum values are case-sensitive and must match exactly | All enums |
| Money is a non-negative integer in minor units; floats → `400` | All money fields |
| Instants are RFC 3339 with `Z`; local times without an offset are rejected | All instants |
| `serviceDate` must be a real calendar date (`2026-02-30` → `400`) | All date fields |

### 17.2 Resource rules

| Resource | Rule | Source |
| --- | --- | --- |
| Search | `origin ≠ destination`; `serviceDate ≥ today`; `serviceDate ≤ today + advanceWindow` | `FR-102`, `FR-103`, `FR-104` |
| Availability | `0 ≤ fromStop < toStop ≤ stopCount − 1` | `FR-202` |
| Hold | 1–`maxSeatsPerHold` passengers; unique seats; all-or-nothing | `FR-301`, `FR-405`, `INV-05`, `Q-25` |
| Hold | TTL exactly 600 s from creation, server clock, never extended | `FR-302`, `FR-303`, `FR-308` |
| Booking | `passengers.length` equals held seat count | `FR-405` |
| Booking | `fullName` 1–120; `ageYears` 0–120; age or date of birth present | `FR-401`, `FR-402` |
| Booking | Total within gateway range 1000–50000000 minor | ADR-0005 |
| Payment | Amount, currency, and `tranId` always compared server-side | `FR-510` |
| Payment | Only one live attempt per booking | `FR-501` |
| Cancellation | Allowed only before the cut-off; terminal states immutable | `FR-703`, `FR-708`, `INV-07` |
| Cancellation | Releases exactly the cancelled passengers' segments | `FR-705` |
| Refund | Total refunded ≤ captured | `FR-804`, `INV-11` |
| Refund | `refundTransId` unique; never complete without provider confirmation | `FR-807`, `FR-803` |
| Route | ≥ 2 stops, contiguous indices, unique stations unless loops approved, non-decreasing distance | `FR-1003`, `D-06` |
| Schedule | `validTo ≥ validFrom`; 1–7 operating days; `HH:mm`; consistent day offsets; stops match the route | `FR-1004`, `D-08` |
| Composition | Unique coach codes and seat numbers; capacity never below confirmed occupancy | `FR-1006`, `FR-1009` |
| Station | IANA timezone; latitude −90…90; longitude −180…180; never deleted | `FR-1001`, `D-04` |

### 17.3 Configurable values (never hard-coded)

| Value | Where it appears | Decision |
| --- | --- | --- |
| Hold TTL (600 s) | `Hold.expiresAt` | `FR-302` ✅ |
| Advance booking window | Search, holds | 🟡 `D-10` |
| Cancellation cut-off | Quote, cancellation | 🟡 `D-37` |
| Fee tiers | Quote, cancellation | 🟡 `D-39` |
| Max passengers per booking | Booking body | 🟡 `Q-24` |
| Max seats per hold | Hold body | 🟡 `Q-25` |
| Max concurrent holds per user | Hold creation | 🟡 `D-24` |
| Rate-limit thresholds | §1.12 | ❓ `Q-18` |
| Pagination cap | §1.9 | ❓ `Q-18` |

---

## 18. Missing decisions (flagged, not invented)

| ID | Decision | Affected endpoints or fields | Impact |
| --- | --- | --- | --- |
| `Q-08` | Guest booking vs mandatory account | Better Auth sign-up and recovery, EP-11, EP-14, EP-17 | Removes or keeps guest booking; Better Auth account creation also depends on it |
| `Q-28`, `Q-29` | Verification factor and secondary lookup identifiers | EP-17, EP-26 | `verification` parameter is a placeholder |
| `Q-13` | What support may do directly; who approves refunds | EP-30, EP-32, EP-33, EP-34 | Roles on these endpoints are provisional |
| `Q-32` | Separation of duties between Ops Admin and Finance | EP-32, EP-33, EP-59 | May require a second approver |
| `Q-20` | Auditor role required; audit visibility | EP-56 | Role set for audit reads |
| `Q-17` | Reporting metrics, export format | EP-54, EP-55 | Response shape and `format` enum are provisional |
| `Q-18` | Scale, latency, rate limits, page caps | §1.9, §1.12 | Numeric limits cannot be fixed |
| `Q-22` | Sold-out vs no-service semantics | EP-09 `resultStatus` | Proposed three-value enum needs confirmation |
| `Q-23` | Price itemisation | `ClassAvailability.priceItems` | Labels and tax/fee split |
| `Q-24`, `Q-25` | Max passengers per booking, seats per hold | EP-11, EP-14 | Validator upper bounds |
| `D-05` | Station alias matching | EP-07 `q` | Matching behaviour |
| `D-06` | Loop routes | EP-42 | Duplicate-station validation |
| `D-09` | Schedule changes with live runs | EP-46, EP-47 | `409` vs migration |
| `D-10` | Advance window | EP-09 | `422 ADVANCE_WINDOW_EXCEEDED` threshold |
| `D-12` | Fare model | EP-50 | Fare matrix shape |
| `D-13` | Operator cancellation refund policy | EP-52 | Fee and reason handling |
| `D-15` | Seat-level vs class-level allocation | EP-10 `includeSeats`, EP-11 `seatIds` | Two alternative contracts; both described |
| `D-16` | Contiguity requirement | EP-11 `contiguous` | Field honoured only if approved |
| `D-17` | Berth/seat preferences | EP-49 `seatType` | Enum values |
| `D-25` | Post-booking changes | EP-18 | Endpoint currently always `422` |
| `D-27`, `D-28`, `D-29` | Passenger categories, gender, identity | EP-14 `passengers[]` | Field presence |
| `D-33` | Notification channels | Better Auth recovery delivery | No notification API exists |
| `D-37` | Cancellation cut-off | EP-23, EP-24 | Eligibility and `cutOffAt` |
| `D-38` | Partial cancellation | EP-23, EP-24 | Whether `passengerIds` is honoured |
| `D-39`, `D-40` | Fee schedule and rounding | EP-23, EP-24 | `feeMinor` computation |
| `D-43` | Duplicate-booking block vs warning | EP-14 | `409` vs advisory notice |
| `risk_level=1` | Manual review vs decline | EP-20, EP-22 | Whether initiation returns `reviewRequired` |
| Password policy | Minimum length, breach-list check | Better Auth sign-up and reset | No approved policy exists |
| Admin role-change audit | Audit module not implemented | EP-58 | Role changes are not yet audited; `INV-14` remains open for this path |
| Health endpoints | Liveness and readiness | — | Not specified in `docs/01`–`docs/05`; omitted rather than invented |
| Run materialisation trigger | Manual vs automatic | EP-48 | `FR-1005` implies automatic; no admin endpoint defined |
| Idempotency retention | How long keys are kept | §1.8 | ADR-0007 leaves the window open |

**Not modelled at all (deliberately).** Notifications, reporting BI integration, waitlists/RAC (`D-19`), quotas (`D-18`), charting (`D-20`), and post-booking changes (`D-25`) have no endpoints because they are either out of scope or undecided.

---

## 19. Next steps

1. **Approve the REST contract** and the error registry in §2.4 (ADR-0011).
2. **Close the blocking decisions** in §18, starting with `Q-08` (guest vs account) and `D-15` (seat vs class), because each removes or duplicates endpoints.
3. **Confirm the password policy used by Better Auth** and the idempotency retention window.
4. **Register the IPN URL** with SSLCOMMERZ sandbox and confirm `product_profile` (ADR-0005).
5. **Freeze `openapi.yaml` as the contract source**; generate client types from it rather than hand-writing them.
6. **Only then** implement — no endpoint may be built while its decision is open.
