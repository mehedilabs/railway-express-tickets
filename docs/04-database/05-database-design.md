# 05 — Database Design: Railway Ticket Booking System

| Field | Value |
| --- | --- |
| Document | Database Design |
| Project | Railway Ticket Booking System |
| Stage | 05 — Data model (pre-implementation) |
| Status | MongoDB and Better Auth identity **Confirmed** (ADR-0013, ADR-0004); remaining schema **Proposed** |
| Technology | **MongoDB 7+ replica set** (ADR-0013); identity collections owned by **Better Auth** (ADR-0004) |
| Inputs | `docs/01`, `docs/02`, `docs/03`, `docs/04`, ADR-0004, ADR-0013, ADR-0014, ADR-0015 |
| Audience | Engineering, DBA, QA |
| Last updated | 2026-12-04 |

> **Scope.** This document defines collections, document shapes, validators, indexes, relationships, and transaction boundaries. It contains **no application models, no ORM schema, and no migration files**.
>
> **Status.** MongoDB is an accepted decision (ADR-0013) and identity storage is owned by **Better Auth** (ADR-0004, Accepted). The 10-minute hold and manual-refund policy are accepted (ADR-0015). Business-domain schema choices that depend on unresolved decisions are flagged inline and consolidated in §19.
>
> **Identity boundary.** Better Auth creates and manages the `user`, `session`, `account`, `verification`, and `jwks` collections. Their exact field shape is defined by the installed Better Auth version and its MongoDB adapter; this document records the observed shape for reference but does not own or migrate it. The earlier proposed `users`, `roles`, `userRoles`, `sessions`, and `passwordResetTokens` collections are **not implemented** and must not be created.

---

## 0. Conventions

| Convention | Rule |
| --- | --- |
| Naming | `camelCase` fields, plural collection names |
| Primary keys | `_id: ObjectId` by default; natural string keys where a stable external identifier exists |
| Timestamps | BSON `Date`, always UTC; station-local rendering is a presentation concern |
| Money | **Integer minor units** (`amountMinor`, int64) plus `currency` |
| Currency | ISO-4217 string, currently `BDT` |
| Statuses | String + `$jsonSchema` `enum` + Zod validation |
| Soft delete | Status field; financial records are never deleted |
| Audit fields | `createdAt`, `updatedAt` on mutable documents |
| Segments | Zero-based `segmentIndex`; journey `[fromStop, toStop)` enumerates `fromStop … toStop-1` |
| References | Store the referenced `_id`; no database-enforced foreign keys |
| Embedding | Only bounded, co-read data (passengers, stops, coaches) |
| Transactions | Multi-document transactions on a replica set, `majority` write concern |

### 0.1 Why integer minor units

MongoDB stores IEEE-754 doubles for JSON numbers. BDT amounts with two decimals are not exactly representable in binary floating point. Storing `1200.00` as `120000` poisha removes rounding ambiguity entirely. `Decimal128` is available but forces explicit decimal arithmetic and driver-specific handling; integer minor units are simpler and exact for this domain.

**Upper bound check:** the gateway maximum is 500,000.00 BDT = 50,000,000 poisha, far below `Number.MAX_SAFE_INTEGER` (9.007 × 10¹⁵). JavaScript `number` is therefore safe. If sub-poisha precision is ever required, the field type changes to `Long` — flagged in §19.

### 0.2 Why `$jsonSchema` plus Zod

| Layer | Purpose |
| --- | --- |
| Zod | Validates untrusted input at the API boundary with actionable messages |
| `$jsonSchema` | Rejects structurally invalid writes at rest, including writes from scripts and jobs |
| Application invariants | Cross-document rules MongoDB cannot express |

`$jsonSchema` uses `validationLevel: "strict"` and `validationAction: "error"`. It is not a substitute for business validation.

### 0.3 Identifier strategy

- `ObjectId` for high-volume internal documents (locks, events, audit).
- Stable string `_id` for reference data (`"DHA"` for a station) where the natural key is genuinely stable.
- Human-facing booking `reference` is separate, random, and unguessable; `_id` is never exposed.

**Flagged:** if the team prefers UUIDs everywhere, the shape is unchanged. Decision required (§19).

---

## 1. Design principles and invariant mapping

| Invariant | Enforced by |
| --- | --- |
| `INV-04` no seat sold twice on a segment | Partial unique index on `seatLocks` |
| `INV-05` multi-passenger bookings atomic | One multi-document transaction per attempt |
| `INV-06` occupancy + holds ≤ capacity | Finite seat set per run; one lock per seat/segment |
| `INV-07` terminal states immutable | Status enum + conditional updates + audit |
| `INV-08` confirmed ⟺ payment + occupancy + ticket | Transaction boundary in §14; reconciliation queries |
| `INV-09` idempotent requests | Unique `idempotencyKeys._id` |
| `INV-10` duplicate callbacks | Unique `paymentEvents.providerEventId` |
| `INV-11` refunds ≤ captured | Checked in transaction + reconciliation job |
| `INV-12` serialised inventory behaviour | Partial unique index + deterministic insert order |
| `INV-13` no money without ticket or tracked refund | State machines + `reconciliationCases` |
| `INV-14` auditable mutations | Append-only `auditLog` |
| `INV-15` single clock | Server `Date`, NTP; no client timestamps |

---

## 2. Collection catalogue

| Domain | Collection | Responsibility |
| --- | --- | --- |
| Identity | `user` | Account identity, `role`, and profile — owned by Better Auth |
| Identity | `session` | Better Auth sessions — owned by Better Auth |
| Identity | `account` | Credential and social-provider accounts — owned by Better Auth |
| Identity | `verification` | Verification and password-recovery tokens — owned by Better Auth |
| Identity | `jwks` | JWT signing keys — owned by the Better Auth JWT plugin |
| Catalogue | `stations` | Physical stations |
| Catalogue | `trains` | Commercial train identity |
| Catalogue | `routes` | Ordered stop sequence (embedded) |
| Catalogue | `travelClasses` | Service classes |
| Catalogue | `schedules` | Timetable pattern with embedded stops/days |
| Catalogue | `runs` | Dated service instance with embedded coaches/seats |
| Catalogue | `fares` | Price per run/class/segment |
| Inventory | `holds` | Temporary reservations (10 minutes) |
| Inventory | `seatLocks` | **The authoritative seat-segment ledger** |
| Booking | `bookings` | Commercial booking with embedded passengers |
| Booking | `bookingStatusHistory` | Lifecycle trail |
| Ticketing | `tickets` | Per-passenger entitlement |
| Payment | `paymentIntents` | Gateway attempts |
| Payment | `paymentEvents` | Raw provider notifications |
| Payment | `refunds` | Refund lifecycle, including manual |
| Payment | `reconciliationCases` | Paid-but-unseated and other exceptions |
| Ops | `auditLog` | Immutable mutation trail |
| Ops | `outboxEvents` | Reliable side-effect dispatch |
| Ops | `idempotencyKeys` | Request replay protection |
| Ops | `notifications` | Delivery tracking |
| Ops | `jobs` | Lease-based scheduled work |
| Ops | `systemSettings` | Policy configuration |
| Ops | `cancellationPolicyTiers` | Fee schedule (pending `D-39`) |

---

## 3. Identity and access

> **Ownership.** Every collection in §3.1–§3.5 is created and migrated by **Better Auth** through its MongoDB adapter (ADR-0004). The application reads and writes only through Better Auth APIs or, where explicitly required, through narrow projections of the `user` collection. The shapes below reflect the installed Better Auth version and are recorded for operational understanding, not as a schema this project migrates. The adapter maps Better Auth's logical `id` to MongoDB `_id` and uses `ObjectId` by default.
>
> **No custom identity tables.** The previously proposed `users`, `roles`, `userRoles`, `sessions`, and `passwordResetTokens` collections are retired. Roles are a single `role` field on `user`, not a separate catalogue, and password hashing, sessions, recovery tokens, and JWT keys are entirely Better Auth-owned.

### 3.1 `user` (Better Auth)

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | Better Auth `id`; exposed as a 24-hex string |
| `name` | string | required | Display name |
| `email` | string | required, unique, lowercase | Better Auth normalises case |
| `emailVerified` | boolean | default `false` | |
| `image` | string \| null | optional | Avatar URL |
| `role` | string | enum `PASSENGER`,`OPERATOR`,`ADMIN`, default `PASSENGER` | Application additional field; `input: false`, so clients cannot set it |
| `createdAt` | Date | required | |
| `updatedAt` | Date | required | |

**Index:** `{ email: 1 }` unique (created by Better Auth).

### 3.2 `session` (Better Auth)

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `userId` | ObjectId | required, references `user._id` | |
| `token` | string | required, unique | Better Auth session token; never logged or returned by the Express API |
| `expiresAt` | Date | required, > `createdAt` | Configured session lifetime (7 days in `web/src/lib/auth.ts`) |
| `ipAddress` | string \| null | optional | |
| `userAgent` | string \| null | optional | |
| `createdAt` | Date | required | |
| `updatedAt` | Date | required | |

**Indexes:** Better Auth-managed; at minimum `{ token: 1 }` unique and a `userId` lookup index.

### 3.3 `account` (Better Auth)

Credential and social-provider accounts. The password for email/password sign-in lives here, hashed by Better Auth; it is never read by the Express API.

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `userId` | ObjectId | required, references `user._id` | |
| `providerId` | string | required | `credential`, `google`, … |
| `accountId` | string | required | Provider account identifier |
| `password` | string \| null | optional | Better Auth-managed hash; credential provider only |
| `accessToken` / `refreshToken` / `idToken` | string \| null | optional | Social providers only |
| `accessTokenExpiresAt` / `refreshTokenExpiresAt` | Date \| null | optional | |
| `scope` | string \| null | optional | Comma-separated granted scopes |
| `createdAt` / `updatedAt` | Date | required | |

**Index:** Better Auth-managed unique provider/account pair.

### 3.4 `verification` (Better Auth)

Verification and password-recovery tokens. A single collection covers email verification, password reset, and other short-lived values.

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `identifier` | string | required |
| `value` | string | required |
| `expiresAt` | Date | required |
| `createdAt` / `updatedAt` | Date | required |

### 3.5 `jwks` (Better Auth JWT plugin)

Signing keys generated by the Better Auth JWT plugin. The public half is published at `/api/auth/jwks`; the private half never leaves the database and is never returned by any API.

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `publicKey` | string | required | JWK JSON |
| `privateKey` | string | required | JWK JSON; secret |
| `alg` | string \| null | optional | Default `EdDSA` |
| `crv` | string \| null | optional | Default `Ed25519` |
| `createdAt` | Date | required | |
| `expiresAt` | Date \| null | optional | Retired keys are filtered out of the live set |

### 3.6 `systemGuards` (application-owned)

A single-document write lock used to serialise sensitive administration checks that span documents. It is not an identity store.

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | string | PK | Guard name, e.g. `adminRole` |
| `updatedAt` | Date | required | Touched inside the transaction that performs the guarded change |

The Admin User Management role update opens a transaction, writes this guard document, counts remaining administrators, and updates the target user. Concurrent demotions therefore serialise on the guard document and cannot both observe a safe count. The guard is created lazily; it does not need seeding.

---

## 4. Catalogue

### 4.1 `stations`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | string | Station code, e.g. `DHA` | Immutable once used |
| `name` | string | required | |
| `timezone` | string | required | IANA name |
| `latitude` | number | optional, −90…90 | |
| `longitude` | number | optional, −180…180 | |
| `status` | string | enum `ACTIVE`,`INACTIVE` | Never deleted (`D-04`) |
| `createdAt`, `updatedAt` | Date | required | |

### 4.2 `trains`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `code` | string | required, unique — train number |
| `name` | string | required |
| `category` | string | optional — `INTERCITY`, `EXPRESS`, `LOCAL`, … (pending confirmation) |
| `status` | string | enum `ACTIVE`,`INACTIVE` |
| `createdAt`, `updatedAt` | Date | required |

### 4.3 `routes` (stops embedded)

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `code` | string | required, unique | |
| `name` | string | required | |
| `direction` | string | optional — `UP`/`DOWN` | |
| `stops` | array | required, ≥ 2 | Embedded ordered stops |
| `stops[].stopIndex` | number | required, ≥ 0, contiguous | |
| `stops[].stationId` | string | required, references `stations._id` | |
| `stops[].distanceKm` | number | required, ≥ 0 | |
| `status` | string | enum `ACTIVE`,`INACTIVE` | |
| `createdAt`, `updatedAt` | Date | required | |

**Integrity:** `stopIndex` contiguity and distance monotonicity are validated in the catalogue service inside one transaction. Duplicate station in a route is rejected unless loops are approved (`D-06`).

### 4.4 `travelClasses`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | string | e.g. `SL`, `3A`, `2A`, `1A`, `CC`, `2S`, `EC` |
| `name` | string | required |
| `description` | string | optional |
| `displayOrder` | number | required |

### 4.5 `schedules` (stops and operating days embedded)

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `trainId` | ObjectId | required | |
| `routeId` | ObjectId | required | |
| `validFrom` | Date | required (date-only) | |
| `validTo` | Date | required, ≥ `validFrom` | |
| `operatingDays` | array of number | required, 0–6 (0 = Monday) | |
| `stops` | array | required, ≥ 2 | Snapshot of route timing |
| `stops[].stopIndex` | number | required | |
| `stops[].stationId` | string | required | Must match the route stop |
| `stops[].arrivalTime` | string | optional — `HH:mm` | Null at origin |
| `stops[].departureTime` | string | optional — `HH:mm` | Null at terminus |
| `stops[].dayOffset` | number | required, ≥ 0 | Days from origin service date |
| `stops[].haltMinutes` | number | optional, ≥ 0 | |
| `status` | string | enum `DRAFT`,`PUBLISHED`,`SUSPENDED`,`ARCHIVED` | |
| `createdAt`, `updatedAt` | Date | required | |

**Overlap policy:** MongoDB cannot express "no overlapping date ranges for the same train". The catalogue service checks for an overlapping `DRAFT`/`PUBLISHED` schedule inside a transaction and rejects it. This is an application guarantee, not a storage guarantee (`D-09`).

### 4.6 `runs` (coaches and seats embedded)

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | The sellable instance |
| `scheduleId` | ObjectId | required | |
| `serviceDate` | Date | required | Origin departure date |
| `stopCount` | number | required, ≥ 2 | Snapshot of route length |
| `status` | string | enum `PLANNED`,`OPEN`,`CLOSED`,`DEPARTED`,`COMPLETED`,`CANCELLED` | |
| `salesOpenAt` | Date | optional | |
| `salesCloseAt` | Date | optional | |
| `coaches` | array | required | Embedded composition |
| `coaches[].coachId` | ObjectId | required | Stable within the run |
| `coaches[].code` | string | required | e.g. `S1`, `B2` |
| `coaches[].classCode` | string | required | References `travelClasses._id` |
| `coaches[].position` | number | required, ≥ 0 | |
| `coaches[].capacity` | number | required, > 0 | |
| `coaches[].seats` | array | required | |
| `coaches[].seats[].seatId` | ObjectId | required | Stable within the run |
| `coaches[].seats[].seatNumber` | string | required | e.g. `32` |
| `coaches[].seats[].position` | number | required | |
| `coaches[].seats[].seatType` | string | optional | Pending `D-17` |
| `coaches[].seats[].isAccessible` | boolean | required, default `false` | |
| `createdAt`, `updatedAt` | Date | required | |

**Indexes:** `{ scheduleId: 1, serviceDate: 1 }` unique; `{ serviceDate: 1, status: 1 }`; `{ status: 1 }`.

**Bounded embedding rule:** a run has a fixed, operationally bounded number of coaches and seats (tens of coaches, hundreds of seats). The document stays well below MongoDB's 16 MB limit. If a future train exceeds that bound, coaches split into a separate collection — flagged in §19.

**Immutability rule:** `coaches[].coachId` and `coaches[].seats[].seatId` must be unique within the run and **immutable once the run is open for sale**. Composition changes after sales open are blocked (`D-09`/`D-14`), because `seatLocks` reference `seatId` for the life of the run.

### 4.7 `fares`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `runId` | ObjectId | required | |
| `classCode` | string | required | |
| `fromStop` | number | required, ≥ 0 | |
| `toStop` | number | required, > `fromStop` | |
| `amountMinor` | number | required, ≥ 0 | Per passenger |
| `currency` | string | required, `BDT` | |
| `createdAt`, `updatedAt` | Date | required | |

**Index:** `{ runId: 1, classCode: 1, fromStop: 1, toStop: 1 }` unique.

**Flag:** if fares are distance-based or dynamically priced, this collection changes shape (`D-12`).

---

## 5. Inventory (the core)

### 5.1 `seatLocks` — the authoritative ledger

This is the most important collection in the system. It holds **both** temporary holds and confirmed allocations, because the partial unique index must see both to prevent overlap.

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `runId` | ObjectId | required | |
| `seatId` | ObjectId | required | Embedded seat identity |
| `segmentIndex` | number | required, ≥ 0, < `run.stopCount - 1` | One document per segment |
| `state` | string | enum `HELD`,`CONFIRMED`,`EXPIRED`,`RELEASED` | |
| `holdId` | ObjectId | optional | Required for `HELD`/`EXPIRED` |
| `bookingId` | ObjectId | optional | Required for `CONFIRMED` |
| `passengerId` | ObjectId | optional | Required for `CONFIRMED` |
| `expiresAt` | Date | optional | Required for `HELD`/`EXPIRED` |
| `createdAt` | Date | required | |
| `updatedAt` | Date | required | |
| `releasedAt` | Date | optional | |

**Document-level invariant (`$jsonSchema` + application):**

```
(state = HELD      ∧ holdId ≠ null ∧ bookingId = null ∧ expiresAt ≠ null)
∨ (state = CONFIRMED ∧ bookingId ≠ null ∧ passengerId ≠ null ∧ holdId = null ∧ expiresAt = null)
∨ (state = EXPIRED   ∧ holdId ≠ null ∧ expiresAt ≠ null)
∨ (state = RELEASED  ∧ (holdId ≠ null ∨ bookingId ≠ null))
```

**The partial unique index (the anti-double-sell guarantee):**

```js
db.seatLocks.createIndex(
  { runId: 1, seatId: 1, segmentIndex: 1 },
  {
    unique: true,
    partialFilterExpression: { state: { $in: ["HELD", "CONFIRMED"] } },
    name: "uniq_active_seat_segment"
  }
)
```

`EXPIRED` and `RELEASED` documents are outside the index predicate, so the seat can be resold.

**Additional indexes**

| Index | Purpose |
| --- | --- |
| `{ holdId: 1 }` partial `holdId != null` | Hold release / conversion |
| `{ bookingId: 1 }` partial `bookingId != null` | Booking view / cancellation |
| `{ state: 1, expiresAt: 1 }` partial `state = "HELD"` | Sweeper |
| `{ runId: 1, segmentIndex: 1, state: 1 }` | Availability scan |

**Referential integrity:** MongoDB has no foreign keys. The Inventory service validates that `seatId` belongs to `runId`, and the Booking service validates that `passengerId` belongs to `bookingId` and that `bookingId` belongs to `runId`, inside the same transaction. A nightly integrity job re-checks (§15.3).

### 5.2 `holds`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `runId` | ObjectId | required | |
| `userId` | ObjectId | optional | Guest holds use `sessionId` |
| `sessionId` | ObjectId | optional | |
| `fromStop` | number | required, ≥ 0 | |
| `toStop` | number | required, > `fromStop` | |
| `passengerCount` | number | required, > 0 | |
| `seatIds` | array of ObjectId | required, length = `passengerCount` | |
| `state` | string | enum `ACTIVE`,`CONSUMED`,`EXPIRED`,`RELEASED` | |
| `idempotencyKey` | string | required, unique | |
| `expiresAt` | Date | required, > `createdAt` | 10 minutes |
| `createdAt`, `updatedAt` | Date | required | |

**Indexes:** `{ idempotencyKey: 1 }` unique; `{ state: 1, expiresAt: 1 }` partial `state = "ACTIVE"`; `{ userId: 1, state: 1 }`.

**Validation:** `userId` or `sessionId` must be present; `seatIds` must be unique; `passengerCount` must equal `seatIds.length`.

---

## 6. Booking

### 6.1 `bookings` (passengers embedded)

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `reference` | string | required, unique, 8–12 chars | Human PNR; unguessable |
| `userId` | ObjectId | optional | Null for guest |
| `runId` | ObjectId | required | |
| `fromStop` | number | required, ≥ 0 | |
| `toStop` | number | required, > `fromStop` | |
| `status` | string | enum `DRAFT`,`PENDING_PAYMENT`,`CONFIRMED`,`PAYMENT_CONFLICT`,`PARTIALLY_CANCELLED`,`CANCELLED`,`COMPLETED`,`EXPIRED`,`FAILED` | |
| `currency` | string | required, `BDT` | |
| `totalAmountMinor` | number | required, ≥ 0 | Snapshot at confirmation |
| `contactEmail` | string | required | |
| `contactPhone` | string | optional | |
| `holdId` | ObjectId | optional | |
| `idempotencyKey` | string | required, unique | |
| `version` | number | required, default 0 | Optimistic concurrency |
| `passengers` | array | required, length ≥ 1 | Embedded |
| `passengers[].passengerId` | ObjectId | required | Stable within booking |
| `passengers[].fullName` | string | required, 1–120 | |
| `passengers[].dateOfBirth` | Date | optional | Either DOB or age |
| `passengers[].ageYears` | number | optional, 0–120 | |
| `passengers[].passengerType` | string | enum `ADULT`,`CHILD`,`INFANT` | `D-27` |
| `passengers[].gender` | string | optional, enum `M`,`F`,`O` | Only if `D-28` |
| `passengers[].seatId` | ObjectId | optional | Set at confirmation |
| `passengers[].fareMinor` | number | required, ≥ 0 | Per-passenger snapshot |
| `passengers[].status` | string | enum `CONFIRMED`,`CANCELLED` | |
| `passengers[].cancelledAt` | Date | optional | |
| `createdAt`, `updatedAt` | Date | required | |
| `confirmedAt` | Date | optional | |
| `cancelledAt` | Date | optional | |
| `expiresAt` | Date | optional | Pending-payment deadline |

**Indexes:** `{ reference: 1 }` unique; `{ idempotencyKey: 1 }` unique; `{ userId: 1, createdAt: -1 }`; `{ runId: 1, status: 1 }`; `{ status: 1, createdAt: 1 }`; `{ contactEmail: 1 }`.

**Validation:** `toStop > fromStop`; `passengers.length` equals held seat count; `status = CONFIRMED` implies `confirmedAt` exists and every passenger has a `seatId`.

### 6.2 `bookingStatusHistory`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `bookingId` | ObjectId | required |
| `fromStatus` | string | optional (initial) |
| `toStatus` | string | required |
| `reason` | string | optional |
| `actorUserId` | ObjectId | optional |
| `createdAt` | Date | required |

**Index:** `{ bookingId: 1, createdAt: 1 }`.

### 6.3 `tickets`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `bookingId` | ObjectId | required | |
| `passengerId` | ObjectId | required | Embedded passenger identity |
| `ticketNumber` | string | required, unique | |
| `verificationCode` | string | required, unique | Signed/opaque |
| `issuedAt` | Date | required | |
| `status` | string | enum `ISSUED`,`VOIDED`,`REISSUED` | |
| `voidedAt` | Date | optional | |

**Indexes:** `{ bookingId: 1, passengerId: 1 }` unique (one ticket per passenger); `{ ticketNumber: 1 }` unique; `{ verificationCode: 1 }` unique.

---

## 7. Payment and refunds

### 7.1 `paymentIntents`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `bookingId` | ObjectId | required | |
| `provider` | string | required, `SSLCOMMERZ` | |
| `mode` | string | required, `SANDBOX` | Enforced by architecture |
| `tranId` | string | required, unique, ≤ 30 chars | Gateway constraint |
| `amountMinor` | number | required, 1000–50000000 | 10.00–500000.00 BDT |
| `currency` | string | required, `BDT` | |
| `status` | string | enum `INITIATED`,`PENDING`,`VALIDATED`,`CAPTURED`,`FAILED`,`CANCELLED`,`EXPIRED` | |
| `gatewaySessionKey` | string | optional | |
| `gatewayPageUrl` | string | optional | |
| `valId` | string | optional | |
| `bankTranId` | string | optional | Required for refunds |
| `riskLevel` | number | optional, 0–1 | |
| `idempotencyKey` | string | required | |
| `createdAt`, `updatedAt` | Date | required | |
| `validatedAt` | Date | optional | |
| `capturedAt` | Date | optional | |

**Indexes:** `{ tranId: 1 }` unique; `{ bookingId: 1 }` partial unique where `status ∈ {INITIATED, PENDING, VALIDATED}` (one live attempt per booking); `{ status: 1, updatedAt: 1 }`; `{ idempotencyKey: 1 }` unique.

### 7.2 `paymentEvents`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `paymentIntentId` | ObjectId | required | |
| `providerEventId` | string | required, unique | `valId` or derived dedupe key |
| `eventType` | string | required — `IPN`, `VALIDATION`, `REFUND` | |
| `payload` | object | required | Raw provider payload |
| `receivedAt` | Date | required | |
| `processedAt` | Date | optional | |

**Indexes:** `{ providerEventId: 1 }` unique; `{ paymentIntentId: 1, receivedAt: 1 }`.

### 7.3 `refunds`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `paymentIntentId` | ObjectId | required | |
| `bookingId` | ObjectId | required | |
| `reconciliationCaseId` | ObjectId | optional | Set for conflict refunds |
| `refundTransId` | string | required, unique, ≤ 30 chars | Idempotency key |
| `refundRefId` | string | optional | Gateway reference |
| `amountMinor` | number | required, > 0 | |
| `currency` | string | required, `BDT` | |
| `status` | string | enum `REQUESTED`,`APPROVED`,`PROCESSING`,`COMPLETED`,`FAILED`,`CANCELLED` | |
| `manual` | boolean | required | `true` for conflict refunds |
| `reason` | string | required | |
| `requestedBy` | ObjectId | optional | |
| `processedBy` | ObjectId | optional | Support actor |
| `createdAt`, `updatedAt` | Date | required | |
| `completedAt` | Date | optional | |

**Indexes:** `{ refundTransId: 1 }` unique; `{ status: 1, updatedAt: 1 }`; `{ bookingId: 1 }`; `{ reconciliationCaseId: 1 }` partial.

**Integrity:** total refunded per payment must never exceed captured (`INV-11`). Enforced inside the refund transaction plus a reconciliation check.

### 7.4 `reconciliationCases`

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `_id` | ObjectId | PK | |
| `type` | string | enum `PAYMENT_CONFLICT`,`ORPHAN_CAPTURE`,`INTEGRITY_DRIFT`,`REFUND_STUCK` | |
| `reason` | string | required — e.g. `HOLD_EXPIRED_SEAT_REASSIGNED` | |
| `bookingId` | ObjectId | optional | |
| `paymentIntentId` | ObjectId | optional | |
| `refundId` | ObjectId | optional | |
| `status` | string | enum `OPEN`,`IN_REVIEW`,`RESOLVED`,`CLOSED` | |
| `assignedTo` | ObjectId | optional | Support user |
| `slaDueAt` | Date | optional | |
| `notes` | array | optional | Appended review notes |
| `createdAt`, `updatedAt` | Date | required | |
| `resolvedAt` | Date | optional | |

**Indexes:** `{ status: 1, createdAt: 1 }`; `{ bookingId: 1 }`; `{ assignedTo: 1, status: 1 }`; `{ slaDueAt: 1 }` partial `status != "CLOSED"`; `{ paymentIntentId: 1, reason: 1 }` **unique** partial `type = "PAYMENT_CONFLICT"` (one conflict case per payment intent and reason).

---

## 8. Operational collections

### 8.1 `auditLog`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `actorUserId` | ObjectId | optional |
| `actorRole` | string | optional |
| `action` | string | required |
| `entityType` | string | required |
| `entityId` | string | required |
| `before` | object | optional |
| `after` | object | optional |
| `ip` | string | optional |
| `requestId` | string | optional |
| `createdAt` | Date | required |

**Indexes:** `{ entityType: 1, entityId: 1, createdAt: -1 }`; `{ actorUserId: 1, createdAt: -1 }`.

**Immutability:** the application role has `insert` only on this collection; `update` and `remove` are revoked. Optional time-based archival.

### 8.2 `outboxEvents`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `aggregateType` | string | required |
| `aggregateId` | string | required |
| `eventType` | string | required |
| `payload` | object | required |
| `status` | string | enum `PENDING`,`PUBLISHED`,`FAILED`,`DEAD` |
| `attempts` | number | required, default 0 |
| `availableAt` | Date | required |
| `lockedBy` | string | optional |
| `lockedAt` | Date | optional |
| `createdAt` | Date | required |
| `publishedAt` | Date | optional |

**Indexes:** `{ status: 1, availableAt: 1 }` partial `status = "PENDING"`; `{ aggregateType: 1, aggregateId: 1 }`.

### 8.3 `idempotencyKeys`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | string | The idempotency key |
| `requestFingerprint` | string | required |
| `responseStatus` | number | optional |
| `responseBody` | object | optional |
| `createdAt` | Date | required |
| `expiresAt` | Date | required |

**Index:** `{ expiresAt: 1 }` TTL with `expireAfterSeconds: 0`.

### 8.4 `notifications`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `bookingId` | ObjectId | optional |
| `channel` | string | enum `EMAIL`,`SMS` |
| `recipient` | string | required |
| `template` | string | required |
| `status` | string | enum `PENDING`,`SENT`,`FAILED` |
| `attempts` | number | required, default 0 |
| `lastError` | string | optional |
| `createdAt` | Date | required |
| `sentAt` | Date | optional |

**Index:** `{ status: 1, createdAt: 1 }` partial `status = "PENDING"`.

### 8.5 `jobs`

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `type` | string | required — `HOLD_SWEEP`, `PAYMENT_RECONCILE`, `REFUND_POLL`, `NOTIFICATION_DISPATCH`, `INTEGRITY_DRIFT`, `AUDIT_RETENTION`, `LOCK_ARCHIVE` |
| `payload` | object | optional |
| `status` | string | enum `PENDING`,`RUNNING`,`DONE`,`FAILED`,`DEAD` |
| `runAt` | Date | required |
| `attempts` | number | required, default 0 |
| `lockedBy` | string | optional |
| `lockedAt` | Date | optional |
| `leaseUntil` | Date | optional |
| `lastError` | string | optional |
| `createdAt` | Date | required |
| `finishedAt` | Date | optional |

**Indexes:** `{ status: 1, runAt: 1 }` partial `status = "PENDING"`; `{ status: 1, leaseUntil: 1 }` partial `status = "RUNNING"`.

**Claim protocol:** `findOneAndUpdate({ status: "PENDING", runAt: { $lte: now } }, { $set: { status: "RUNNING", lockedBy, lockedAt: now, leaseUntil }, $inc: { attempts: 1 } }, { sort: { runAt: 1 }, returnDocument: "after" })`. A running job whose lease expired is reclaimable.

### 8.6 `systemSettings` and `cancellationPolicyTiers`

`systemSettings`:

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | string | Setting key |
| `value` | any | required |
| `updatedAt` | Date | required |
| `updatedBy` | ObjectId | optional |

`cancellationPolicyTiers`:

| Field | Type | Constraints |
| --- | --- | --- |
| `_id` | ObjectId | PK |
| `name` | string | required |
| `minHoursBefore` | number | required, ≥ 0 |
| `maxHoursBefore` | number | required, > `minHoursBefore` |
| `feePercent` | number | required, 0–100 |
| `feeFlatMinor` | number | required, default 0, ≥ 0 |
| `active` | boolean | required, default `true` |

> **Pending `D-39`.** The tier shape is proposed; the actual fee schedule is not decided.

---

## 9. Document relationship diagram

MongoDB has no foreign keys. The lines below are **logical references** enforced by application services and the integrity job. `USER`, `SESSION`, and `ACCOUNT` are the Better Auth-owned collections; the application references `USER._id` but does not own those documents.

```mermaid
erDiagram
    USER ||--o{ SESSION : authenticates
    USER ||--o{ ACCOUNT : has

    STATIONS ||--o{ ROUTES : appears_in
    ROUTES ||--o{ SCHEDULES : used_by
    TRAINS ||--o{ SCHEDULES : operates
    SCHEDULES ||--o{ RUNS : materialises
    RUNS ||--o{ FARES : priced_by
    TRAVEL_CLASSES ||--o{ FARES : applies_to

    RUNS ||--o{ HOLDS : held_on
    USER ||--o{ HOLDS : creates
    HOLDS ||--o{ SEAT_LOCKS : reserves
    RUNS ||--o{ SEAT_LOCKS : on_run
    BOOKINGS ||--o{ SEAT_LOCKS : confirms

    USER ||--o{ BOOKINGS : makes
    RUNS ||--o{ BOOKINGS : booked_on
    HOLDS ||--o| BOOKINGS : converts_to
    BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : transitions
    BOOKINGS ||--o{ TICKETS : issues

    BOOKINGS ||--o{ PAYMENT_INTENTS : paid_by
    PAYMENT_INTENTS ||--o{ PAYMENT_EVENTS : receives
    PAYMENT_INTENTS ||--o{ REFUNDS : refunded_by
    BOOKINGS ||--o{ REFUNDS : cancelled_by
    BOOKINGS ||--o{ RECONCILIATION_CASES : raises
    REFUNDS ||--o| RECONCILIATION_CASES : resolves

    USER ||--o{ AUDIT_LOG : acts
    USER ||--o{ NOTIFICATIONS : receives
```

```mermaid
erDiagram
    SEAT_LOCKS {
        ObjectId id PK
        ObjectId runId FK
        ObjectId seatId
        int segmentIndex
        string state
        ObjectId holdId FK
        ObjectId bookingId FK
        ObjectId passengerId
        Date expiresAt
    }
    BOOKINGS {
        ObjectId id PK
        string reference
        ObjectId runId FK
        int fromStop
        int toStop
        string status
        int totalAmountMinor
        array passengers
        Date confirmedAt
    }
    PAYMENT_INTENTS {
        ObjectId id PK
        ObjectId bookingId FK
        string tranId
        int amountMinor
        string status
        string valId
        string bankTranId
    }
    REFUNDS {
        ObjectId id PK
        ObjectId paymentIntentId FK
        ObjectId bookingId FK
        string refundTransId
        int amountMinor
        string status
        boolean manual
    }
    RECONCILIATION_CASES {
        ObjectId id PK
        string type
        string reason
        ObjectId bookingId FK
        ObjectId refundId FK
        string status
        ObjectId assignedTo
    }
```

---

## 10. Seat inventory and journey-segment modelling

### 10.1 Segment identity

A run has `stopCount = n` stops, indexed `0 … n-1`. Segment `k` spans stop `k` to `k+1`. A journey from stop `i` to stop `j` occupies segments `i … j-1`.

| Journey | Stops | Segments | Lock documents per seat |
| --- | --- | --- | --- |
| A→B | 0→1 | `0` | 1 |
| B→D | 1→3 | `1, 2` | 2 |
| A→D | 0→3 | `0, 1, 2` | 3 |

### 10.2 Why one document per segment

A single "sold" flag cannot represent a seat sold A→C but free C→D. A range field cannot be enforced by a unique index. Enumerating segments turns the overlap problem into an **equality uniqueness** problem, which MongoDB can enforce atomically.

Cost: `passengers × segments` documents per booking. For a 2-passenger A→D booking on a 4-stop run, that is 6 documents. This is bounded and acceptable.

### 10.3 Availability query shape

```js
// Seats in run R and class C that have no active lock on any requested segment
db.seatLocks.find({
  runId: R,
  seatId: { $in: candidateSeatIds },
  segmentIndex: { $in: requestedSegments },
  $or: [
    { state: "CONFIRMED" },
    { state: "HELD", expiresAt: { $gt: now } }
  ]
})
```

Any returned document means that seat is unavailable for the journey. The unique partial index serves this probe.

> **Expired-but-unswept locks** are still `HELD` and therefore still block. The sweeper bounds the window; the conflict handler may reclaim a lock with `expiresAt <= now` and retry once (§11.4).

### 10.4 Capacity

Capacity is implicit: `runs.coaches[].capacity` and the finite embedded `seats` array. A class cannot exceed its seats because every confirmed lock consumes a distinct `seatId`.

**Flag:** if class-level (non-seat) allocation is chosen (`D-15`), this model must add a class-level counter and is materially different.

---

## 11. Concurrency and duplicate-allocation prevention

### 11.1 The race

Two transactions read "seat 3 free", then both attempt to insert the same lock key. Without a storage-level guarantee, both commit.

### 11.2 The guarantee

The partial unique index rejects the second insert with duplicate-key error `11000`. The application maps this to `409 SEAT_UNAVAILABLE`.

Because all locks for the party are inserted in **one transaction**, a single duplicate aborts every insert — preserving `INV-05`.

### 11.3 Transaction protocol (create hold)

| Step | Action |
| --- | --- |
| 1 | `session.startTransaction({ readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } })` |
| 2 | Validate request and idempotency key |
| 3 | Load the run; validate seats belong to the run and segments are in range |
| 4 | Build lock documents for every `(seat, segment)` pair |
| 5 | `insertMany(locks, { ordered: true })` in deterministic `(seatId, segmentIndex)` order |
| 6 | On `11000` → `abortTransaction`, return conflict identifying affected seats |
| 7 | Insert the hold document |
| 8 | Insert the idempotency record |
| 9 | `commitTransaction()` with `maxCommitTimeMS` |
| 10 | Retry only on `TransientTransactionError` / `UnknownTransactionCommitResult`, bounded |

**Rules**

- All seats for a party are inserted in **one** transaction; any conflict aborts all.
- A concurrent insert may surface as `WriteConflict` rather than `11000`; `withTransaction` retries it, and the retry observes the winner's lock and fails with `11000`.
- Transactions never call the payment gateway.
- `maxCommitTimeMS` and a bounded retry policy prevent pile-ups.
- Duplicate-key conflicts are **never retried**; they are real losses.

### 11.4 Expired-lock reclamation

An expired lock is still inside the partial index predicate until it is swept. The conflict handler may:

1. Detect that the conflicting lock has `state = "HELD"` and `expiresAt <= now`.
2. Conditionally update it to `EXPIRED` in a short transaction:
   `findOneAndUpdate({ _id: lockId, state: "HELD", expiresAt: { $lte: now } }, { $set: { state: "EXPIRED", updatedAt: now } })`.
3. Retry the allocation **once**.
4. If it still conflicts, fail with `SEAT_UNAVAILABLE`.

The matched-count check is essential: a concurrent confirmation may have won.

### 11.5 Confirmation protocol

| Step | Action |
| --- | --- |
| 1 | Start transaction (`snapshot`, `majority`) |
| 2 | Load booking and payment intent; verify `VALIDATED` and amount/currency match |
| 3 | Verify the hold belongs to the booking. **Expiry alone does not fail confirmation** — the seat may still be free |
| 4 | For each passenger's seat: if a `HELD` lock exists, update it to `CONFIRMED`; if no `HELD` lock exists (`EXPIRED`/`RELEASED`), **insert** new `CONFIRMED` locks for the journey |
| 5 | If an insert fails with `11000` (seat reassigned) → **abort this transaction**. In a **separate** transaction: set booking `PAYMENT_CONFLICT`, create the reconciliation case and the manual refund obligation |
| 6 | Update booking `PENDING_PAYMENT → CONFIRMED` with a conditional filter on current status |
| 7 | Insert one ticket per passenger (unique index prevents duplicates) |
| 8 | Insert outbox event |
| 9 | Commit |

This handles both expiry cases:

- **Expired but seat still free:** new `CONFIRMED` locks are inserted; the unique index accepts them.
- **Expired and seat reassigned:** the insert collides with the winner's active lock; the transaction aborts and the recovery path runs — **no ticket, no auto-refund, manual obligation** (ADR-0015).

### 11.6 Duplicate prevention matrix

| Duplicate source | Control |
| --- | --- |
| Client retry | `bookings.idempotencyKey` unique |
| Double payment submit | `paymentIntents` partial unique on live attempt |
| Gateway duplicate `tranId` | `tranId` unique |
| Duplicate IPN | `paymentEvents.providerEventId` unique |
| Double confirmation | Conditional update + transaction |
| Double ticket | `tickets (bookingId, passengerId)` unique |
| Double refund | `refunds.refundTransId` unique |
| Same seat twice in one hold | `seatLocks` partial unique `(runId, seatId, segmentIndex)` |
| Overlapping journey on same seat | Same partial unique index, per segment |
| Cross-run seat allocation | Application validation + `runId` in every lock |

---

## 12. Indexing strategy

| Collection | Index | Type | Rationale |
| --- | --- | --- | --- |
| `user` | `{ email: 1 }` | Unique | Better Auth-managed; login |
| `session` | `{ token: 1 }` | Unique | Better Auth-managed; session lookup |
| `session` | `{ userId: 1 }` | Compound | Better Auth-managed; revoke by user |
| `account` | `{ providerId: 1, accountId: 1 }` | Unique | Better Auth-managed; provider link |
| `systemGuards` | `{ _id: 1 }` | Default | Last-admin serialisation |
| `stations` | `{ _id: 1 }` | Default | Code lookup |
| `trains` | `{ code: 1 }` | Unique | Train lookup |
| `routes` | `{ code: 1 }` | Unique | Route lookup |
| `schedules` | `{ trainId: 1, status: 1 }` | Compound | Overlap check |
| `schedules` | `{ validFrom: 1, validTo: 1 }` | Compound | Date search |
| `runs` | `{ scheduleId: 1, serviceDate: 1 }` | Unique | One run per schedule/date |
| `runs` | `{ serviceDate: 1, status: 1 }` | Compound | Search and operations |
| `fares` | `{ runId: 1, classCode: 1, fromStop: 1, toStop: 1 }` | Unique | Fare lookup |
| `seatLocks` | `{ runId: 1, seatId: 1, segmentIndex: 1 }` partial active | **Unique** | **Availability probe + anti-overlap** |
| `seatLocks` | `{ holdId: 1 }` partial | Compound | Hold release |
| `seatLocks` | `{ bookingId: 1 }` partial | Compound | Booking view |
| `seatLocks` | `{ state: 1, expiresAt: 1 }` partial `HELD` | Compound | Sweeper |
| `seatLocks` | `{ runId: 1, segmentIndex: 1, state: 1 }` | Compound | Availability scan |
| `holds` | `{ idempotencyKey: 1 }` | Unique | Replay |
| `holds` | `{ state: 1, expiresAt: 1 }` partial `ACTIVE` | Compound | Sweeper |
| `holds` | `{ userId: 1, state: 1 }` | Compound | Per-user hold cap |
| `bookings` | `{ reference: 1 }` | Unique | Retrieval |
| `bookings` | `{ idempotencyKey: 1 }` | Unique | Replay |
| `bookings` | `{ userId: 1, createdAt: -1 }` | Compound | Account history |
| `bookings` | `{ runId: 1, status: 1 }` | Compound | Operations |
| `bookings` | `{ status: 1, createdAt: 1 }` | Compound | Reconciliation |
| `bookingStatusHistory` | `{ bookingId: 1, createdAt: 1 }` | Compound | Timeline |
| `tickets` | `{ bookingId: 1, passengerId: 1 }` | Unique | One per passenger |
| `tickets` | `{ ticketNumber: 1 }` | Unique | Lookup |
| `paymentIntents` | `{ tranId: 1 }` | Unique | Gateway correlation |
| `paymentIntents` | `{ bookingId: 1 }` partial live | Unique | One live attempt |
| `paymentIntents` | `{ status: 1, updatedAt: 1 }` | Compound | Reconciliation |
| `paymentEvents` | `{ providerEventId: 1 }` | Unique | Dedupe |
| `refunds` | `{ refundTransId: 1 }` | Unique | Idempotency |
| `refunds` | `{ status: 1, updatedAt: 1 }` | Compound | Poller |
| `refunds` | `{ reconciliationCaseId: 1 }` partial | Compound | Conflict case view |
| `reconciliationCases` | `{ status: 1, createdAt: 1 }` | Compound | Support queue |
| `reconciliationCases` | `{ assignedTo: 1, status: 1 }` | Compound | Workload |
| `reconciliationCases` | `{ slaDueAt: 1 }` partial `status != CLOSED` | Compound | SLA breach alert |
| `reconciliationCases` | `{ paymentIntentId: 1, reason: 1 }` partial `type = PAYMENT_CONFLICT` | **Unique** | One conflict case per intent/reason |
| `auditLog` | `{ entityType: 1, entityId: 1, createdAt: -1 }` | Compound | Investigation |
| `auditLog` | `{ actorUserId: 1, createdAt: -1 }` | Compound | Actor review |
| `outboxEvents` | `{ status: 1, availableAt: 1 }` partial `PENDING` | Compound | Dispatcher |
| `idempotencyKeys` | `{ expiresAt: 1 }` | TTL | Cleanup |
| `notifications` | `{ status: 1, createdAt: 1 }` partial `PENDING` | Compound | Dispatcher |
| `jobs` | `{ status: 1, runAt: 1 }` partial `PENDING` | Compound | Claim |
| `jobs` | `{ status: 1, leaseUntil: 1 }` partial `RUNNING` | Compound | Reclaim |

**Guidelines**

- No speculative indexes. Each entry maps to a named access pattern.
- Prefer partial indexes for state-scoped queries.
- Revisit with real query plans and `explain()` after implementation (`NFR-105`).
- Every index has a write cost; the lock indexes are deliberately minimal.

---

## 13. Unique constraint summary

| Constraint | Collection | Definition |
| --- | --- | --- |
| User email | `user` | `{ email: 1 }` unique (Better Auth-managed) |
| Session token | `session` | `{ token: 1 }` unique (Better Auth-managed) |
| Provider account | `account` | `{ providerId: 1, accountId: 1 }` unique (Better Auth-managed) |
| Station code | `stations` | `_id` (natural key) |
| Train code | `trains` | `{ code: 1 }` unique |
| Route code | `routes` | `{ code: 1 }` unique |
| Run per schedule/date | `runs` | `{ scheduleId: 1, serviceDate: 1 }` unique |
| Fare per run/class/segment | `fares` | `{ runId, classCode, fromStop, toStop }` unique |
| Hold idempotency | `holds` | `{ idempotencyKey: 1 }` unique |
| Booking reference | `bookings` | `{ reference: 1 }` unique |
| Booking idempotency | `bookings` | `{ idempotencyKey: 1 }` unique |
| Payment `tranId` | `paymentIntents` | `{ tranId: 1 }` unique |
| One live payment attempt | `paymentIntents` | Partial unique `{ bookingId: 1 }` |
| Provider event | `paymentEvents` | `{ providerEventId: 1 }` unique |
| Refund idempotency | `refunds` | `{ refundTransId: 1 }` unique |
| One conflict case per intent/reason | `reconciliationCases` | Partial unique `{ paymentIntentId: 1, reason: 1 }` |
| Ticket per passenger | `tickets` | `{ bookingId: 1, passengerId: 1 }` unique |
| Ticket number | `tickets` | `{ ticketNumber: 1 }` unique |
| **No overlapping seat occupancy** | `seatLocks` | **Partial unique `{ runId, seatId, segmentIndex }` where state active** |

---

## 14. Transaction requirements

| ID | Transaction | Read/write concern | Must be atomic with |
| --- | --- | --- | --- |
| TX-01 | Create hold | snapshot / majority | All lock documents, hold, idempotency record |
| TX-02 | Confirm booking | snapshot / majority | Locks→CONFIRMED, booking, tickets, outbox |
| TX-03 | Cancel booking | snapshot / majority | Locks→RELEASED, booking, refund, outbox |
| TX-04 | Process refund | snapshot / majority | Refund status, audit, outbox |
| TX-05 | Expire holds | local / majority | Lock state, hold state |
| TX-06 | Publish schedule | snapshot / majority | Schedule, runs |
| TX-07 | Cancel run | snapshot / majority | Run status, bookings, refunds, outbox |
| TX-08 | Payment conflict | snapshot / majority | Booking `PAYMENT_CONFLICT`, reconciliation case, refund obligation, outbox |
| TX-09 | Change a user role | snapshot / majority | `systemGuards` write lock, administrator count, `user.role` update |

**Global rules**

- Multi-document transactions require a replica set; standalone MongoDB is unsupported.
- Use `session.withTransaction()` for automatic retry on transient errors.
- `writeConcern: { w: "majority" }` for money and inventory writes.
- `readConcern: "snapshot"` inside booking transactions.
- `maxCommitTimeMS` bounded (e.g. 5 s).
- Never perform network I/O inside a transaction.
- Deadlock avoidance: deterministic `(seatId, segmentIndex)` ordering.
- Long-running reconciliation runs outside booking transactions, in batches.

---

## 15. Data validation and integrity rules

### 15.1 Database-enforced (`$jsonSchema`)

| Rule | Mechanism |
| --- | --- |
| Required fields present | `required` |
| Field types correct | `bsonType` |
| Status values valid | `enum` |
| Money non-negative | `minimum: 0` |
| Segment index non-negative | `minimum: 0` |
| State/owner consistency | `$jsonSchema` conditional (`if`/`then`) or `$expr` |
| No overlapping active lock | Partial unique index |

Example validator for `seatLocks`:

```js
db.createCollection("seatLocks", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["runId", "seatId", "segmentIndex", "state", "createdAt", "updatedAt"],
      properties: {
        runId: { bsonType: "objectId" },
        seatId: { bsonType: "objectId" },
        segmentIndex: { bsonType: "int", minimum: 0 },
        state: { enum: ["HELD", "CONFIRMED", "EXPIRED", "RELEASED"] },
        holdId: { bsonType: ["objectId", "null"] },
        bookingId: { bsonType: ["objectId", "null"] },
        passengerId: { bsonType: ["objectId", "null"] },
        expiresAt: { bsonType: ["date", "null"] }
      }
    }
  },
  validationLevel: "strict",
  validationAction: "error"
})
```

### 15.2 Application-enforced (documented, not DB-expressible)

| Rule | Why not in MongoDB |
| --- | --- |
| `segmentIndex < run.stopCount - 1` | Cross-document reference |
| Seat belongs to run | Cross-document reference |
| `seatId` unique within run | Embedded array rule; service-validated |
| Composition immutable after sales open | Business rule (`D-09`/`D-14`) |
| Passenger belongs to booking and run | Cross-document reference |
| Route distance monotonicity | Embedded array rule; service-validated |
| Stop-time ordering and day offsets | Embedded array rule; service-validated |
| Status transition legality | State machine |
| Refund total ≤ captured | Aggregate across documents |
| Passenger count = seat count | Cross-document aggregate |
| Booking total = sum of passenger fares | Aggregate |
| Fare equals fare table at time of booking | Snapshot policy |
| Schedule validity covers run date | Cross-document |
| Hold not expired at confirmation | Time-dependent |

### 15.3 Integrity job

A scheduled `INTEGRITY_DRIFT` job checks, in batches:

1. Active locks whose `runId` or `seatId` no longer exists.
2. Confirmed locks with no corresponding booking/passenger.
3. Confirmed bookings with missing tickets or missing confirmed locks.
4. Refund totals exceeding captured amounts.
5. Holds `ACTIVE` past `expiresAt` beyond the sweeper grace period.

Findings create `reconciliationCases` and alert. Nothing is silently repaired without an audit record.

### 15.4 Deletion policy

| Data | Policy |
| --- | --- |
| Users | Soft delete (`status = DELETED`) |
| Stations, trains, routes | Deactivate, never delete |
| Runs with bookings | Never delete; cancel/archive |
| Bookings, payments, refunds, tickets | Never hard-delete |
| Sessions, reset tokens, idempotency keys | TTL cleanup |
| Locks for completed runs | Archive after retention window |

---

## 16. Sample documents

> Identifiers are shortened for readability. Production uses `ObjectId` (or UUID) values.

### 16.1 Catalogue

**`stations`**

```json
[
  { "_id": "DHA", "name": "Dhaka", "timezone": "Asia/Dhaka", "status": "ACTIVE" },
  { "_id": "COM", "name": "Comilla", "timezone": "Asia/Dhaka", "status": "ACTIVE" },
  { "_id": "FEN", "name": "Feni", "timezone": "Asia/Dhaka", "status": "ACTIVE" },
  { "_id": "CTG", "name": "Chattogram", "timezone": "Asia/Dhaka", "status": "ACTIVE" }
]
```

**`routes`**

```json
{
  "_id": "r-dha-ctg",
  "code": "DHA-CTG",
  "name": "Dhaka–Chattogram",
  "stops": [
    { "stopIndex": 0, "stationId": "DHA", "distanceKm": 0 },
    { "stopIndex": 1, "stationId": "COM", "distanceKm": 97 },
    { "stopIndex": 2, "stationId": "FEN", "distanceKm": 152 },
    { "stopIndex": 3, "stationId": "CTG", "distanceKm": 246 }
  ],
  "status": "ACTIVE"
}
```

**`schedules`**

```json
{
  "_id": "sch-701",
  "trainId": "tr-701",
  "routeId": "r-dha-ctg",
  "validFrom": "2026-12-01",
  "validTo": "2027-03-31",
  "operatingDays": [0, 1, 2, 3, 4, 5, 6],
  "stops": [
    { "stopIndex": 0, "stationId": "DHA", "departureTime": "07:00", "dayOffset": 0 },
    { "stopIndex": 1, "stationId": "COM", "arrivalTime": "08:10", "departureTime": "08:12", "dayOffset": 0 },
    { "stopIndex": 2, "stationId": "FEN", "arrivalTime": "09:00", "departureTime": "09:02", "dayOffset": 0 },
    { "stopIndex": 3, "stationId": "CTG", "arrivalTime": "10:30", "dayOffset": 0 }
  ],
  "status": "PUBLISHED"
}
```

**`runs`** (coaches and seats embedded; truncated)

```json
{
  "_id": "run-1202",
  "scheduleId": "sch-701",
  "serviceDate": "2026-12-02",
  "stopCount": 4,
  "status": "OPEN",
  "coaches": [
    {
      "coachId": "coach-s1",
      "code": "S1",
      "classCode": "CC",
      "position": 0,
      "capacity": 4,
      "seats": [
        { "seatId": "seat-1", "seatNumber": "1", "position": 1, "isAccessible": false },
        { "seatId": "seat-2", "seatNumber": "2", "position": 2, "isAccessible": false },
        { "seatId": "seat-3", "seatNumber": "3", "position": 3, "isAccessible": false },
        { "seatId": "seat-4", "seatNumber": "4", "position": 4, "isAccessible": true }
      ]
    }
  ]
}
```

### 16.2 Inventory — the E-02 scenario

Coach `S1`, class `CC`, seats 1–4. After three bookings, `seatLocks` contains:

```json
[
  { "runId": "run-1202", "seatId": "seat-1", "segmentIndex": 0, "state": "CONFIRMED", "bookingId": "bk-1", "passengerId": "bp-1" },
  { "runId": "run-1202", "seatId": "seat-1", "segmentIndex": 1, "state": "CONFIRMED", "bookingId": "bk-1", "passengerId": "bp-1" },
  { "runId": "run-1202", "seatId": "seat-2", "segmentIndex": 1, "state": "CONFIRMED", "bookingId": "bk-2", "passengerId": "bp-2" },
  { "runId": "run-1202", "seatId": "seat-2", "segmentIndex": 2, "state": "CONFIRMED", "bookingId": "bk-2", "passengerId": "bp-2" },
  { "runId": "run-1202", "seatId": "seat-4", "segmentIndex": 2, "state": "CONFIRMED", "bookingId": "bk-3", "passengerId": "bp-3" }
]
```

Seat 3 has no locks and is free for `[0,3)`. This is the correctness proof for `INV-04`.

### 16.3 Booking with embedded passengers

A two-passenger booking for `[0,2)` (DHA→FEN) is valid because seats 3 and 4 are free on both segments. Seat 4 is already occupied for `[2,3)` by `bp-3`, but that range does not overlap `[0,2)`.

```json
{
  "_id": "bk-4",
  "reference": "RX7K2M9Q",
  "userId": "u-1",
  "runId": "run-1202",
  "fromStop": 0,
  "toStop": 2,
  "status": "CONFIRMED",
  "currency": "BDT",
  "totalAmountMinor": 240000,
  "contactEmail": "ayesha@example.com",
  "holdId": "hold-1",
  "idempotencyKey": "idem-bk-4",
  "version": 1,
  "passengers": [
    { "passengerId": "bp-4", "fullName": "Ayesha Rahman", "ageYears": 31, "passengerType": "ADULT", "seatId": "seat-3", "fareMinor": 120000, "status": "CONFIRMED" },
    { "passengerId": "bp-5", "fullName": "Rahim Uddin", "ageYears": 34, "passengerType": "ADULT", "seatId": "seat-4", "fareMinor": 120000, "status": "CONFIRMED" }
  ],
  "confirmedAt": "2026-11-29T10:05:00Z",
  "createdAt": "2026-11-29T09:55:00Z",
  "updatedAt": "2026-11-29T10:05:00Z"
}
```

The corresponding locks add:

```json
[
  { "runId": "run-1202", "seatId": "seat-3", "segmentIndex": 0, "state": "CONFIRMED", "bookingId": "bk-4", "passengerId": "bp-4" },
  { "runId": "run-1202", "seatId": "seat-3", "segmentIndex": 1, "state": "CONFIRMED", "bookingId": "bk-4", "passengerId": "bp-4" },
  { "runId": "run-1202", "seatId": "seat-4", "segmentIndex": 0, "state": "CONFIRMED", "bookingId": "bk-4", "passengerId": "bp-5" },
  { "runId": "run-1202", "seatId": "seat-4", "segmentIndex": 1, "state": "CONFIRMED", "bookingId": "bk-4", "passengerId": "bp-5" }
]
```

Seat 4 now carries **two non-overlapping occupancy sets**: `[0,2)` for `bp-5` and `[2,3)` for `bp-3`. The unique index accepts this and rejects any third lock that intersects either range.

### 16.4 Payment and ticket

**`paymentIntents`**

```json
{
  "_id": "pi-1",
  "bookingId": "bk-4",
  "provider": "SSLCOMMERZ",
  "mode": "SANDBOX",
  "tranId": "RX7K2M9Q-1",
  "amountMinor": 240000,
  "currency": "BDT",
  "status": "CAPTURED",
  "valId": "1711291234567A1B2C3D4",
  "bankTranId": "1711291234567",
  "riskLevel": 0,
  "createdAt": "2026-11-29T10:00:00Z",
  "validatedAt": "2026-11-29T10:04:50Z",
  "capturedAt": "2026-11-29T10:04:50Z"
}
```

**`tickets`**

```json
[
  { "_id": "tk-1", "bookingId": "bk-4", "passengerId": "bp-4", "ticketNumber": "TK-2026-000001", "verificationCode": "vc_7f3a...", "issuedAt": "2026-11-29T10:05:00Z", "status": "ISSUED" },
  { "_id": "tk-2", "bookingId": "bk-4", "passengerId": "bp-5", "ticketNumber": "TK-2026-000002", "verificationCode": "vc_9c1b...", "issuedAt": "2026-11-29T10:05:00Z", "status": "ISSUED" }
]
```

### 16.5 Partial cancellation and refund

Passenger `bp-5` cancels. Paid fare 1200.00 BDT, fee 20% → refund 960.00 BDT.

```json
{
  "_id": "rf-1",
  "paymentIntentId": "pi-1",
  "bookingId": "bk-4",
  "refundTransId": "RF-RX7K2M9Q-1",
  "amountMinor": 96000,
  "currency": "BDT",
  "status": "PROCESSING",
  "manual": false,
  "reason": "PASSENGER_CANCELLATION",
  "createdAt": "2026-11-29T12:00:00Z"
}
```

The `bp-5` locks for segments `0` and `1` transition to `RELEASED`. Seat 4 remains occupied for segment `2` by `bp-3`, so only `[0,2)` becomes sellable again — exactly the segment-level release required by `BR-11.3`.

### 16.6 Payment-conflict case (hold expired, seat reassigned)

```json
{
  "_id": "rc-1",
  "type": "PAYMENT_CONFLICT",
  "reason": "HOLD_EXPIRED_SEAT_REASSIGNED",
  "bookingId": "bk-9",
  "paymentIntentId": "pi-9",
  "refundId": "rf-9",
  "status": "OPEN",
  "assignedTo": null,
  "slaDueAt": "2026-11-30T10:10:20Z",
  "notes": [],
  "createdAt": "2026-11-29T10:10:20Z",
  "updatedAt": "2026-11-29T10:10:20Z"
}
```

```json
{
  "_id": "rf-9",
  "paymentIntentId": "pi-9",
  "bookingId": "bk-9",
  "reconciliationCaseId": "rc-1",
  "refundTransId": "RF-RX8N3P1T-1",
  "amountMinor": 120000,
  "currency": "BDT",
  "status": "REQUESTED",
  "manual": true,
  "reason": "HOLD_EXPIRED_SEAT_REASSIGNED",
  "createdAt": "2026-11-29T10:10:20Z"
}
```

No gateway call is made. Support must approve and process this refund.

---

## 17. Data lifecycle and retention

| Data | Retention | Mechanism |
| --- | --- | --- |
| Bookings, payments, refunds, tickets | Per jurisdiction (`Q-14`) | Never deleted |
| Audit log | Per policy (`Q-30`) | Time-based archival |
| Sessions | Until expiry + short grace | TTL index |
| Password reset tokens | Until expiry | TTL index |
| Idempotency keys | Until booking terminal + grace | TTL index |
| Outbox events | After publish + grace | Pruning job |
| Payment events | Per financial retention | Raw provider evidence |
| Seat locks (completed runs) | Archive after retention window | Archival job |

**Flag:** retention periods are undecided. The collections support them; the policy does not exist yet.

---

## 18. Growth, archival, and sharding

| Collection | Strategy | Trigger |
| --- | --- | --- |
| `seatLocks` | Archive locks for runs past a retention window; optional shard by `runId` | When the collection exceeds operational comfort |
| `auditLog` | Time-based archival | From day one if volume is high |
| `paymentEvents` | Time-based archival | Optional |
| `bookings` | No sharding initially | Revisit at scale |

**Sharding note:** if `seatLocks` is ever sharded, the shard key must be included in the unique index. `runId` is the natural candidate, and the unique index `{ runId, seatId, segmentIndex }` already includes it. This is a deliberate design choice, not an accident.

**Document size note:** embedding coaches and seats in a run is safe for normal train sizes. If a future composition exceeds a few thousand seats, split coaches into their own collection — flagged in §19.

---

## 19. Unresolved decisions affecting the schema

| ID | Decision | Schema impact | Blocking |
| --- | --- | --- | --- |
| D-01/D-02 | Inventory ownership and data source | Whether catalogue collections are authoritative or mirrored | **Yes** |
| D-03 | Single vs multi-operator catalogue | Optional `operators` collection and operator references | **Yes** |
| D-06 | Loop routes | Duplicate station validation in `routes.stops` | No |
| D-08 | Operating-day representation | `schedules.operatingDays` shape | No |
| D-09 | Schedule overlap policy | Application check only; no unique index possible | **Yes** |
| D-12 | Fare model | `fares` shape; distance vs matrix | No |
| D-14 | Composition changes after sales open | Seat ID stability in `runs` | No |
| D-15 | Seat-level vs class-level allocation | `seatLocks` vs class counters | **Yes** |
| D-17 | Berth/seat preference rules | `coaches[].seats[].seatType` values | No |
| D-18 | Quotas | New `quotas` / `quotaAllocations` collections | **Yes** |
| D-19 | Waitlist/RAC | Booking states and negative inventory | **Yes** |
| D-20 | Charting | Provisional vs final seat assignment | No |
| D-21 | Different journeys within one booking | `bookings.fromStop`/`toStop` shape | No |
| D-24 | Concurrent holds per user | Hold-cap index and validator | No |
| D-25 | Changes/reschedule | Booking versioning and reallocation | **Yes** |
| D-27 | Passenger categories | `passengerType` enum values | No |
| D-28 | Gender requirement | `passengers.gender` | No |
| D-29 | Identity requirements | New `passengerIdentity` collection | No |
| D-38 | Partial cancellation | Passenger-level status (already supported) | No |
| D-39 | Fee schedule | `cancellationPolicyTiers` values | **Yes** |
| D-40 | Rounding | Minor-unit rules | No |
| Q-14 | Jurisdiction/retention | Retention and deletion policy | **Yes** |
| Q-24 | Max passengers per booking | Validator upper bound | No |
| Q-25 | Max seats per hold | Validator upper bound | No |
| Q-30 | Audit retention | Archival policy | No |
| — | ObjectId vs UUID | All `_id` fields | No (proposed) |
| — | Sub-poisha precision | `amountMinor` type | No (not needed now) |
| — | Coach/seat embedding limit | Split `coaches` collection | No (not needed now) |

---

## 20. Next steps

1. **Approve the identifier strategy** (ObjectId vs UUID) and the minor-unit money convention.
2. **Confirm the MongoDB hosting plan** supports multi-document transactions, `majority` write concern, and the required backup model.
3. **Resolve the blocking decisions** in §19 — especially `D-15` (seat vs class allocation), which changes the core model.
4. **Decide whether cross-document integrity** is enforced only in services or also by a scheduled integrity job (recommended: both).
5. **Then** produce repositories and index/validator scripts — explicitly out of scope for this document.
