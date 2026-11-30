# ADR-0002: PostgreSQL as Primary Datastore

| Field | Value |
| --- | --- |
| Status | **Superseded by [ADR-0013](ADR-0013-mongodb-primary-datastore.md)** |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead |
| Related | `docs/04` §7 |

> **Superseded.** The product owner selected MongoDB on 2026-11-29. This record is retained for history; it is **not** the current decision. See ADR-0013 and ADR-0014.

## Context

The domain's central invariant is that a seat may not be occupied twice on the same segment (`INV-04`). Under concurrency, this must be enforced by the storage layer, not by application checks (`INV-12`). The system also needs multi-row transactions, referential integrity, and complex availability queries.

Two candidates were evaluated: PostgreSQL and MongoDB.

## Decision

Use **PostgreSQL** as the system of record.

Key reasons:

1. **Exclusion constraints** (`EXCLUDE USING gist` with range overlap) can enforce non-overlapping seat occupancy directly in the database.
2. Native multi-row ACID transactions cover inventory, booking, and payment atomically.
3. Foreign keys and partial unique indexes protect referential and business integrity.
4. Strong query capability for availability and reporting.
5. `JSONB` provides document-style flexibility for variable catalogue attributes.

## Consequences

### Positive

- Correctness of `INV-04` no longer depends on application timing.
- One consistent transactional boundary for booking.
- Mature tooling, backups, and point-in-time recovery.
- Rich indexing for availability queries.

### Negative

- Requires a `btree_gist` extension for the exclusion constraint.
- Schema migrations require discipline.
- Vertical scaling limits apply (mitigated by replicas and partitioning).

### Risks

- **Constraint complexity.** Mitigation: document the model, test concurrency explicitly, provide a fallback (unique index + locking) if the exclusion approach proves problematic.
- **Operational burden.** Mitigation: managed PostgreSQL service.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| MongoDB | No exclusion constraints; conditional uniqueness is limited; correctness would rely on application logic under concurrency. |
| MySQL | Lacks native range exclusion constraints; weaker JSON support. |
| DynamoDB | No multi-row transactions with the required semantics; poor ad-hoc query fit. |
| SQLite | Not suitable for concurrent production booking. |

## Approval required

**No action required.** This ADR is superseded by [ADR-0013](ADR-0013-mongodb-primary-datastore.md). It is retained for historical context only.
