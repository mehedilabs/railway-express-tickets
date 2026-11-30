# ADR-0014: Segment-Lock Documents for Seat Inventory

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Engineering Lead |
| Supersedes | ADR-0006 (PostgreSQL exclusion constraint) |
| Related | ADR-0013, `docs/04` §12, `docs/05` §5, §11 |

## Context

MongoDB has no exclusion constraint. The invariant `INV-04` — *a seat may not be occupied twice on the same segment* — must still hold under concurrency.

A seat's journey is a contiguous range of segment indices `[i, j)`. On a run with `n` stops there are `n-1` segments. Enumerating those segments gives a small, bounded set of keys.

## Decision

Maintain a **`seatLocks` collection** with **one document per (run, seat, segment)**.

```
{
  _id: ObjectId,
  runId, seatId, segmentIndex,
  state: "HELD" | "CONFIRMED" | "EXPIRED" | "RELEASED",
  holdId, bookingId, passengerId,
  expiresAt,
  createdAt, updatedAt
}
```

`_id` is an `ObjectId`, **not** a composite string. A released or expired document must remain for history while the same seat-segment is sold again, so the natural key cannot be the primary key. Uniqueness among **active** documents is enforced by the partial index below.

### Uniqueness

A **partial unique index**:

```
{ runId: 1, seatId: 1, segmentIndex: 1 }
unique: true
partialFilterExpression: { state: { $in: ["HELD", "CONFIRMED"] } }
```

`EXPIRED` and `RELEASED` documents are excluded, so the seat can be resold.

### Allocation protocol

1. Start a session and a multi-document transaction.
2. For every passenger and every segment in `[i, j)`, insert a `HELD` lock.
3. If any insert fails with duplicate key (`11000`), abort the whole transaction.
4. Commit with `writeConcern: majority`.

All-or-nothing across the party is preserved because a single duplicate aborts the transaction.

### State transitions

| Event | Change |
| --- | --- |
| Hold created | Insert `HELD` locks with `expiresAt` |
| Booking confirmed, hold still active | `HELD → CONFIRMED`, set `bookingId`/`passengerId` |
| Booking confirmed, hold expired but seat still free | Insert new `CONFIRMED` locks for the journey (the partial index admits them) |
| Booking confirmed, hold expired and seat reassigned | Insert collides with an active lock (`11000`); abort and enter the payment-conflict path |
| Hold expired | `HELD → EXPIRED` by sweeper |
| Booking cancelled | `CONFIRMED → RELEASED` for the cancelled passengers' segments |
| Hold released | `HELD → RELEASED` |

### Atomic updates

- Status transitions use conditional `findOneAndUpdate` with the expected current state in the filter.
- The matched-count is checked; zero matches means the transition already happened or is invalid.
- Confirmation never relies on a read-then-write gap.
- When no `HELD` lock survives, confirmation **inserts** `CONFIRMED` locks and lets the partial unique index decide whether the seat is still free.

## Consequences

### Positive

- Reproduces the anti-double-sell guarantee without an exclusion constraint.
- Bounded document count: `passengers × segments` per booking.
- Works with the existing hold model and 10-minute TTL.
- Partial index keeps released/expired history without blocking resale.

### Negative

- More documents than a single seat row: a 3-segment journey for 2 passengers creates 6 locks.
- Requires a replica set and transactions.
- Index size grows with sold seat-segments.
- No range operator: the application must enumerate segments (acceptable; stop counts are small).

### Risks

| Risk | Mitigation |
| --- | --- |
| Partial lock set after a crash | Transaction atomicity; sweeper; reconciliation |
| Hot-run contention | Short transactions, bounded retries, deterministic insert order |
| Orphaned locks | Expiry sweeper + integrity check |
| Transaction size limits | Bounded party size and route length (`Q-24`, `Q-25`) |

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Single seat document with an embedded occupancy array | Array updates are not safely concurrency-controlled without versioning; harder to reason about |
| Optimistic versioning on the seat document | Correct but requires retry storms under contention; less clear than unique keys |
| Application-level locks (Redis) | Adds a dependency and split-brain risk; database must remain the source of truth |
| PostgreSQL exclusion constraint | Not available (ADR-0013) |

## Approval required

Confirm the `seatLocks` model, the partial unique index, and the transaction protocol.
