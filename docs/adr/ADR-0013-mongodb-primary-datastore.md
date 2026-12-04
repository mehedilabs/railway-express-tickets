# ADR-0013: MongoDB as Primary Datastore

| Field | Value |
| --- | --- |
| Status | **Accepted** (product-owner decision, 2026-11-29) |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead |
| Supersedes | ADR-0002 (PostgreSQL) |
| Related | ADR-0014, ADR-0015, `docs/04` §7, `docs/05` |

## Context

ADR-0002 selected PostgreSQL because its exclusion constraint can enforce non-overlapping seat occupancy at the storage layer. The product owner has since decided to use **MongoDB**, based on prior team experience and delivery confidence.

The decision is accepted. The architectural obligation is therefore to **reproduce the correctness guarantee** that the exclusion constraint provided, without pretending MongoDB has an equivalent feature.

MongoDB has:

- no exclusion constraints and no range-overlap enforcement;
- multi-document ACID transactions, but only on a **replica set** (or sharded cluster);
- partial unique indexes, which are the primitive we can build on;
- atomic single-document updates (`findOneAndUpdate`, `$inc`, `$setOnInsert`);
- no joins; aggregation pipelines replace them at a cost.

## Decision

Use **MongoDB 7+** as the system of record.

Supporting decisions:

1. **Replica set is mandatory** in every environment (single-node locally), because booking confirmation requires multi-document transactions.
2. **Seat allocation correctness is rebuilt with segment-lock documents** and a partial unique index — see ADR-0014.
3. **Bounded embedding** is used where data is read together and bounded (passengers in a booking, stops in a schedule, coaches in a run). Unbounded or independently queried data is referenced (bookings, payments, audit).
4. **Money is stored as integer minor units** (`amountMinor`, int64) plus an ISO currency code, avoiding floating-point and Decimal128 arithmetic ambiguity.
5. **Schema validation** is applied at two levels: MongoDB `$jsonSchema` validators for structural safety, and Zod at the application boundary for business validation.
6. **Indexes are designed from named access patterns**, not speculatively.
7. **Identity collections are owned by Better Auth.** The `user`, `session`, `account`, `verification`, and `jwks` collections are created and managed by Better Auth in the Next.js application. Express reads `user` for authorised administration (list, search, role update) and never writes passwords, sessions, or signing keys. See ADR-0004.

## Consequences

### Positive

- Team familiarity reduces delivery risk.
- Flexible documents suit an evolving catalogue (stations, routes, schedules).
- Single-document reads for booking and run views avoid joins.
- Horizontal scaling options exist if volume demands them.
- Transactions are available for the critical confirmation path.

### Negative

- **No storage-level overlap prevention.** Correctness depends on the segment-lock protocol and disciplined transactions.
- Transactions require a replica set; standalone MongoDB is not sufficient.
- No foreign keys; referential integrity is application-enforced.
- Reporting and ad-hoc queries are weaker than SQL.
- Schema drift is a real risk without strict validation.

### Risks

| Risk | Mitigation |
| --- | --- |
| Duplicate seat allocation | Segment-lock documents + partial unique index (ADR-0014) |
| Partial writes | Multi-document transactions with `majority` write concern |
| Orphaned locks after a crash | Sweeper + reconciliation job |
| Unbounded document growth | Bounded embedding rule; split collections when exceeded |
| Weak reporting | Purpose-built read models and aggregation pipelines |
| Schema drift | `$jsonSchema` validators + Zod + contract tests |

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| PostgreSQL (ADR-0002) | Rejected by product-owner decision. |
| Hybrid: MongoDB for catalogue, PostgreSQL for inventory | Adds two datastores and dual-write consistency problems; rejected. |
| MySQL | Same exclusion-constraint gap as MongoDB, without the team's familiarity. |

## Approval required

**Accepted.** Implementation must follow ADR-0014 for inventory correctness. Any departure from the segment-lock protocol requires a new ADR.
