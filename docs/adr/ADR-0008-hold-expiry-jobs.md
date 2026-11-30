# ADR-0008: Hold Expiry and Scheduled Jobs

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Engineering Lead |
| Related | `docs/04` §12.3, `FR-302`–`FR-304`, `D-22`, `D-23` |

## Context

Temporary holds protect seats during checkout (`docs/03` §7). Holds must expire deterministically against a single clock (`INV-15`) and must stop blocking inventory at expiry, regardless of when cleanup runs.

## Decision

- Holds carry `expiresAt`.
- Availability treats a hold as active only while `expiresAt > now()`.
- A **worker** sweeps expired holds frequently and marks them `EXPIRED`.
- The inventory conflict handler may reclaim an expired lock and retry once.
- All timing uses the authoritative server clock.

Jobs are implemented with a **`jobs` collection in MongoDB**, claimed atomically with `findOneAndUpdate` (lease + owner). No separate queue infrastructure is introduced for the MVP.

```js
// Claim one due job atomically
db.jobs.findOneAndUpdate(
  { status: "PENDING", runAt: { $lte: now } },
  { $set: { status: "RUNNING", lockedBy: workerId, lockedAt: now },
    $inc: { attempts: 1 } },
  { sort: { runAt: 1 }, returnDocument: "after" }
)
```

A job whose lease expires is reclaimable, so a crashed worker cannot strand work.

### Job inventory

| Job | Purpose | Cadence |
| --- | --- | --- |
| Hold sweeper | Expire stale holds and release their segment locks | Every minute |
| Payment reconciliation | Query unresolved intents; detect expired-hold conflicts | Every 5 minutes |
| Refund poller | Advance processing refunds | Every 5 minutes |
| Notification dispatcher | Send outbox events | Continuous |
| Audit retention | Prune per policy | Daily |

## Consequences

### Positive

- No extra infrastructure (Redis) for the MVP.
- Jobs share the same datastore and transaction boundary as the domain.
- Expiry semantics are explicit and testable.
- Lease-based claiming survives worker crashes.

### Negative

- The database carries job load.
- A hand-rolled queue is less feature-rich than a dedicated broker.
- Sweeper lag is possible; the reclaim path is essential.

### Risks

- **Clock skew.** Mitigation: NTP, drift alerting, single time source.
- **Sweeper failure.** Mitigation: health check and alert on lag.
- **Job contention with booking traffic.** Mitigation: low-priority workers, separate connection pool.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Redis + BullMQ | Extra infrastructure not justified at MVP scale. |
| Agenda | Adds a dependency for behaviour a small `jobs` collection covers. |
| Database triggers | Not applicable in MongoDB; poor observability. |
| Lazy expiry only | Leaves stale locks and unpredictable conflicts. |

## Approval required

Confirm the `jobs` collection, the lease protocol, and the sweep cadence.
