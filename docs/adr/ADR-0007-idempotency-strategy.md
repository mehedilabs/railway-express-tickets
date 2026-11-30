# ADR-0007: Idempotency and Duplicate Prevention

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Engineering Lead |
| Related | `docs/04` §10.6, `INV-09`, `INV-10` |

## Context

Clients retry. Networks time out. Payment providers deliver duplicate callbacks. Without idempotency, retries create duplicate bookings and duplicate charges (`INV-09`). The system must be safe to retry at every boundary.

## Decision

Apply idempotency at three layers:

### 1. API requests

- Every state-changing request that can move money or inventory carries a client-supplied `Idempotency-Key`.
- The server stores key → outcome (including failures).
- Replay returns the stored outcome; it never re-executes.
- A different key for the same seats is a **new attempt** and re-evaluates availability.

### 2. Payment gateway

- Each booking attempt maps to a unique `tran_id`.
- Confirmation uses a conditional update guarded by intent state.
- Duplicate IPNs are deduplicated on `val_id`/`tran_id` and current state.
- The Validation API returning `VALIDATED` (repeat call) is treated as success.

### 3. Downstream effects

- Ticket generation is idempotent per passenger.
- Refunds use a unique `refund_trans_id`.
- Notifications are deduplicated by event id.

## Consequences

### Positive

- Retries are safe by construction.
- Duplicate charges and bookings are prevented.
- Reconciliation has a stable key to correlate on.

### Negative

- Requires storage for idempotency records and a retention policy.
- Adds a required header to mutating endpoints.
- Poorly chosen keys can mask legitimate new attempts.

### Risks

- **Key reuse across different payloads.** Mitigation: store a payload fingerprint; reject mismatched reuse.
- **Unbounded growth.** Mitigation: TTL-based retention after the booking is terminal.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| No idempotency, rely on UI | Fails on network retries and provider duplicates. |
| Database unique constraints only | Prevents duplicates but cannot return the original outcome. |
| Provider-side idempotency only | Does not protect booking creation or refunds. |

## Approval required

Confirm the idempotency contract and retention window.
