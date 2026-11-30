# ADR-0010: Observability and Error Handling

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Engineering Lead, Operations |
| Related | `docs/04` §13, `NFR-601`–`NFR-605` |

## Context

Booking and payment failures must be diagnosable without exposing sensitive data. Operators need to detect money/inventory divergence quickly. The system must distinguish user errors from defects from dependency failures.

## Decision

### Error handling

- A single error taxonomy mapped to stable HTTP status codes and machine-readable codes.
- RFC 9457 Problem Details responses.
- No stack traces, internal identifiers, or PII in responses.
- Domain errors are explicit types; unexpected errors are logged with a correlation id and returned as a generic 500.
- Retries only for idempotent operations, with exponential backoff and bounded attempts.

### Observability

- **Structured JSON logs** with request id, trace id, user id (where permitted), route, status, latency.
- **OpenTelemetry** traces across HTTP, database, and gateway calls.
- **Metrics**: RED (rate, errors, duration) per endpoint; business metrics (bookings confirmed, payments validated, holds expired, refunds pending).
- **Alerting** on payment validation failures, amount mismatches, reconciliation divergence, constraint violations above threshold, sweeper lag, and stuck refunds.
- **Audit** stored separately and append-only.

### Redaction

- Names, emails, phone numbers, and card fragments are redacted in logs.
- Gateway credentials and session tokens are never logged.

## Consequences

### Positive

- Fast diagnosis of booking/payment incidents.
- Clear separation between user error and system defect.
- Auditable trail independent of logs.
- Portable, vendor-neutral instrumentation.

### Negative

- Instrumentation adds code and runtime overhead.
- Log volume requires retention management.
- Alert tuning is ongoing work.

### Risks

- **PII leakage in logs.** Mitigation: central redaction and review.
- **Alert fatigue.** Mitigation: threshold tuning and runbooks.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Ad-hoc console logging | Not diagnosable at scale; risks PII leakage. |
| Vendor-specific SDKs | Lock-in; OpenTelemetry is portable. |
| Audit merged with logs | Logs are mutable and rotated; audit must be immutable. |

## Approval required

Confirm the observability stack and the audit retention period (`Q-30`).
