# ADR-0005: SSLCOMMERZ Sandbox Payment Gateway

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead, Security |
| Related | `docs/04` §10, `FR-5xx`, `FR-8xx` |
| Source | Official SSLCOMMERZ documentation — https://developer.sslcommerz.com/ |

## Context

The project requires online payment collection for bookings. The approved decision is:

- Gateway: **SSLCOMMERZ only**.
- Mode: **Sandbox/test only**.
- No real-money transactions and no live credentials.
- No Stripe or other provider.
- Integration must remain modular for future replacement.

SSLCOMMERZ is a hosted-redirect gateway: the merchant server creates a session, redirects the customer, receives an IPN, and must validate the transaction server-side before trusting it.

## Decision

Integrate SSLCOMMERZ behind a **PaymentGateway port** with a single adapter.

### Endpoints (sandbox)

| Purpose | Method | Endpoint |
| --- | --- | --- |
| Create session | POST | `https://sandbox.sslcommerz.com/gwprocess/v4/api.php` |
| Validate transaction | GET | `https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php` |
| Refund / query | GET | `https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php` |

### Flow

1. Booking creates a payment intent with a unique `tran_id` and a snapshot of the amount.
2. Server calls the session API with `store_id`, `store_passwd`, `total_amount`, `currency=BDT`, `tran_id`, callback URLs, `ipn_url`, and customer/product fields.
3. Server redirects the browser to `GatewayPageURL`.
4. SSLCOMMERZ sends an **IPN** to the server and redirects the browser to success/fail/cancel.
5. Server validates via the Validation API and compares `tran_id`, `amount`, and `currency` to the stored intent.
6. Only then is the payment marked validated and the booking confirmed idempotently.

### Trust rules

- Redirect callbacks are **UX only** and never confirm a booking.
- IPN payload is untrusted until validated server-side.
- No confirmation without a successful Validation API response.
- Amount and currency mismatches are rejected and alerted.

### Idempotency

- `tran_id` is unique per booking attempt.
- Payment intent transitions are monotonic.
- Duplicate IPNs are no-ops.
- Confirmation is guarded by a conditional update.
- Ticket generation is idempotent.

### Refunds

- Refund API requires `bank_tran_id` and a unique `refund_trans_id`.
- Refund status is polled via `refund_ref_id`.
- Refunds are never marked complete without gateway confirmation.
- **Refunds are manual in this iteration.** The system records the obligation and a support agent triggers the refund; no automatic refund is issued.

### Sandbox guardrails

- `PAYMENT_MODE=sandbox` is enforced at startup.
- Non-sandbox base URLs are rejected in configuration.
- Live credential patterns cause startup failure.
- No card data is stored or logged.

## Consequences

### Positive

- Local payment methods supported for the target market.
- Hosted page keeps card data out of scope.
- Adapter isolates gateway specifics, enabling future replacement.
- Sandbox mode eliminates financial risk during development.

### Negative

- Gateway availability and latency affect checkout.
- Validation requires an extra server-to-server call.
- IPN must be publicly reachable.
- Gateway constraints must be respected (see below).

### Risks

- **Callback loss.** Mitigation: reconciliation job using the Transaction Query API.
- **Amount tampering.** Mitigation: server-side amount/currency comparison.
- **Sandbox/live confusion.** Mitigation: startup guard and explicit configuration.
- **`risk_level=1` transactions.** Policy pending; default recommendation is manual review hold.

## Gateway constraints

| Constraint | Consequence |
| --- | --- |
| `total_amount` 10.00–500000.00 BDT | Reject out-of-range totals before initiation |
| `tran_id` ≤ 30 characters | Compact reference format |
| Callback URLs ≤ 255 characters | Short, stable URLs |
| TLS 1.2+ | Enforced at the edge |
| `store_passwd` in requests | Treat as secret; never log |

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Stripe | Excluded by approved decision. |
| bKash direct | Not approved; SSLCOMMERZ covers mobile banking. |
| Manual bank transfer | No automated confirmation; poor UX. |

## Approval required

Confirm the adapter design, the `risk_level=1` policy, and the **manual** refund policy. Confirm sandbox store credentials and the correct `product_profile` for rail tickets with SSLCOMMERZ.
