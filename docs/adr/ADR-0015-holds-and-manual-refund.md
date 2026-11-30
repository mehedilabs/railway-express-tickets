# ADR-0015: Ten-Minute Holds and Manual Refund on Expiry Conflict

| Field | Value |
| --- | --- |
| Status | **Accepted** (product-owner decision, 2026-11-29) |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead |
| Related | ADR-0014, `docs/03` §7, `docs/04` §10.7, `docs/05` §7 |

## Context

Seats must be protected during checkout. The approved product decision is:

1. Keep a **10-minute temporary hold** during checkout.
2. Do **not** auto-extend the hold when payment starts.
3. If payment succeeds **after** the hold expired **and** the seat was reassigned, handle it through **reconciliation and a manual refund**.
4. **No automatic refund** in this iteration.
5. Payments are **SSLCOMMERZ sandbox only**, so no real money is at risk.

## Decision

- Holds have a **10-minute TTL**, configurable, evaluated against server time.
- A sweeper marks expired holds `EXPIRED` and marks their locks `EXPIRED`.
- Payment completion after expiry is **not** auto-extended.
- If the seat is still free at confirmation, the booking confirms normally.
- If the seat was reassigned, confirmation fails and the system creates:
  - a `reconciliationCases` record with reason `HOLD_EXPIRED_SEAT_REASSIGNED`;
  - a `refunds` record in `REQUESTED` state, marked `manual`;
  - a support notification;
  - booking state `PAYMENT_CONFLICT`.
- A support agent reviews and triggers the refund through the SSLCOMMERZ refund API.
- No gateway refund is issued automatically.

## Consequences

### Positive

- Passengers get a fair, protected checkout window.
- Seat allocation stays correct: the winner is whoever commits the lock first.
- Money and ticket state remain reconcilable.
- Sandbox mode means no real financial exposure during development.

### Negative

- A passenger can pay and still lose the seat.
- Support carries a manual queue and must meet a refund SLA.
- `INV-13` weakens from "automatic refund path" to "recorded refund obligation".

### Risks

| Risk | Mitigation |
| --- | --- |
| Paid-but-unseated passenger | Reconciliation case + manual refund + notification |
| Refund queue backlog | SLA, dashboard, alert on age |
| Support error | Audited actions, refund idempotency by `refundTransId` |
| Repeat occurrences | Monitor rate; revisit auto-extension or auto-refund later |

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Auto-extend hold on payment start | Rejected by product decision; keeps seats locked longer |
| Automatic refund on conflict | Deferred to a future iteration |
| No holds | Rejected; increases paid-but-unseated cases |
| Longer hold TTL | Rejected; 10 minutes is the approved value |

## Approval required

**Accepted.** Automatic refund and hold auto-extension are explicitly out of scope for this iteration.
