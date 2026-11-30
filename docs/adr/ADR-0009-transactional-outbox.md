# ADR-0009: Transactional Outbox for Domain Events

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Engineering Lead |
| Related | `docs/04` §5, `FR-1303`, `INV-14` |

## Context

Booking confirmation must trigger notifications, audit records, and reconciliation markers. If these side effects are performed inline, a failure after commit either loses them or forces a rollback of a valid booking. If performed before commit, they may fire for a transaction that later rolls back.

## Decision

Use the **transactional outbox** pattern:

1. Within the business transaction, write the domain event to an `outbox` collection.
2. A worker reads unpublished events and dispatches them (email, audit projection, reconciliation).
3. Dispatch is at-least-once; handlers must be idempotent.
4. Events are marked published only after successful handling.
5. The dispatcher claims events with a conditional `findOneAndUpdate` and a lease, so two workers cannot publish the same event concurrently.

## Consequences

### Positive

- No lost side effects after commit.
- No phantom notifications for rolled-back transactions.
- Decouples booking latency from email/provider latency.
- Provides an audit-friendly event trail.

### Negative

- Eventual consistency for notifications.
- Requires idempotent handlers and a dispatcher.
- The outbox collection needs pruning.

### Risks

- **Duplicate delivery.** Mitigation: idempotent handlers keyed by event id.
- **Stuck events.** Mitigation: retry with backoff and a dead-letter state with alerting.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Inline side effects | Can lose notifications or block booking on provider latency. |
| Direct message broker | Adds infrastructure and still needs an outbox for atomicity. |
| Change streams | Useful for notification fan-out, but not a durable outbox for side effects that must survive a restart. |

## Approval required

Confirm the outbox pattern and retention policy.
