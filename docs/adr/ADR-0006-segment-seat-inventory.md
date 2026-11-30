# ADR-0006: Segment-Based Seat Inventory

| Field | Value |
| --- | --- |
| Status | **Superseded by [ADR-0014](ADR-0014-segment-lock-documents.md)** |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead |
| Related | `docs/04` §12, `docs/03` §4–§7 |

> **Superseded.** The PostgreSQL exclusion-constraint approach is no longer applicable after the MongoDB decision (ADR-0013). The segment-range *model* remains valid; the enforcement mechanism is replaced by segment-lock documents in ADR-0014.

## Context

A seat can be sold to different passengers on non-overlapping journey segments. Storing a single "sold" flag per seat overbooks and under-sells simultaneously (`docs/03` E-02). Correctness must hold under concurrency (`INV-04`, `INV-12`).

## Decision

Model occupancy as a **range over segment indices** per seat, and enforce non-overlap with a PostgreSQL **exclusion constraint**:

```
EXCLUDE USING gist (
  run_id WITH =,
  seat_id WITH =,
  segment_range WITH &&
) WHERE (state IN ('HELD','CONFIRMED'))
```

Requires the `btree_gist` extension.

### Transaction discipline

- One transaction per booking attempt.
- Lock inventory in deterministic seat order to avoid deadlock.
- Keep transactions short; no external calls inside them.
- Bounded retry on conflict.

### Holds

- `state=HELD` with `expires_at`.
- Availability considers `HELD AND expires_at > now()` or `CONFIRMED`.
- A sweeper marks expired holds.
- A conflict handler may reclaim expired rows and retry once.

## Consequences

### Positive

- `INV-04` is enforced by the database, not by application timing.
- Partial-route reuse works correctly.
- Multi-seat bookings are atomic in one transaction.
- No distributed locking required.

### Negative

- Exclusion constraints are less familiar to many engineers.
- Requires the `btree_gist` extension.
- Expired holds cannot be filtered by `now()` inside the constraint predicate (not immutable), so a sweeper and a reclaim path are required.
- Range updates (splitting a booking) are more complex than row flags.

### Risks

- **Sweeper lag.** Mitigation: frequent sweep, conflict-time reclaim, monitoring.
- **Complexity.** Mitigation: thorough concurrency tests and documentation.
- **Extension availability.** Mitigation: managed PostgreSQL supports `btree_gist`; verify before provisioning.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Boolean "seat sold" flag | Cannot represent partial-route reuse; overbooks and under-sells. |
| One row per seat per segment with unique index | Correct but multiplies rows; still needs expiry handling. Viable fallback. |
| Application-level locking only | Violates `INV-12`; fails under multiple instances. |
| Redis distributed locks | Adds a dependency and a split-brain risk; database is the source of truth. |

## Approval required

**No action required.** This ADR is superseded by [ADR-0014](ADR-0014-segment-lock-documents.md). The segment-range model remains valid; the enforcement mechanism changed.
