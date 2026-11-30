# ADR-0011: REST API with Problem Details

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Engineering Lead |
| Related | `docs/04` §13.2 |

## Context

The frontend and backend are separate applications. The API must be predictable, cacheable where appropriate, easy to document, and straightforward to consume. The domain is resource-oriented (journeys, holds, bookings, payments, refunds).

## Decision

Use **REST over JSON** with:

- Resource-oriented URLs and standard HTTP verbs.
- OpenAPI 3.1 documentation generated from the implementation.
- RFC 9457 Problem Details for errors.
- Cursor or page-based pagination for collections.
- Idempotency-Key header on mutating endpoints.
- Versioning via URL prefix (`/api/v1`).

## Consequences

### Positive

- Simple to consume and debug.
- Good HTTP caching for catalogue and search where safe.
- Tooling support and clear documentation.
- Natural fit for the domain.

### Negative

- Over/under-fetching for complex screens.
- Multiple round trips for composite views.

### Risks

- **Chatty clients.** Mitigation: purpose-built read endpoints for composite screens.
- **Version drift.** Mitigation: explicit versioning and deprecation policy.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| GraphQL | Adds complexity and query-cost risk; not needed for a bounded domain. |
| gRPC | Excellent for internal services; poor browser fit without a proxy. |
| tRPC | Tight coupling to TypeScript clients; less portable. |

## Approval required

Confirm REST and the versioning scheme.
