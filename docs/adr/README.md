# Architecture Decision Records

This directory records significant architectural decisions for the Railway Ticket Booking System.

## Status values

| Status | Meaning |
| --- | --- |
| **Proposed** | Written and awaiting the product owner's approval. Not binding. |
| **Accepted** | Approved and binding. Changes require a superseding ADR. |
| **Rejected** | Considered and declined. Retained for history. |
| **Superseded** | Replaced by a later ADR (linked). |

All ADRs are **Proposed — requires approval** unless marked **Accepted** or **Superseded** below.

## Index

| ADR | Title | Status |
| --- | --- | --- |
| [ADR-0001](ADR-0001-modular-monolith.md) | Modular monolith architecture | Proposed |
| [ADR-0002](ADR-0002-postgresql-primary-datastore.md) | PostgreSQL as primary datastore | **Superseded by ADR-0013** |
| [ADR-0003](ADR-0003-typescript-stack.md) | TypeScript stack (Next.js + Express) | **Accepted** |
| [ADR-0004](ADR-0004-better-auth-jwt.md) | Authentication with Better Auth and JWT | **Accepted** |
| [ADR-0005](ADR-0005-sslcommerz-sandbox-payments.md) | SSLCOMMERZ sandbox payment gateway | Proposed |
| [ADR-0006](ADR-0006-segment-seat-inventory.md) | Segment-based seat inventory | **Superseded by ADR-0014** |
| [ADR-0007](ADR-0007-idempotency-strategy.md) | Idempotency and duplicate prevention | Proposed |
| [ADR-0008](ADR-0008-hold-expiry-jobs.md) | Hold expiry and scheduled jobs | Proposed |
| [ADR-0009](ADR-0009-transactional-outbox.md) | Transactional outbox for events | Proposed |
| [ADR-0010](ADR-0010-observability-error-handling.md) | Observability and error handling | Proposed |
| [ADR-0011](ADR-0011-rest-api-problem-details.md) | REST API with Problem Details | Proposed |
| [ADR-0012](ADR-0012-environments-secrets.md) | Environments, configuration, and secrets | Proposed |
| [ADR-0013](ADR-0013-mongodb-primary-datastore.md) | MongoDB as primary datastore | **Accepted** |
| [ADR-0014](ADR-0014-segment-lock-documents.md) | Segment-lock documents for seat inventory | Proposed |
| [ADR-0015](ADR-0015-holds-and-manual-refund.md) | Ten-minute holds and manual refund on expiry conflict | **Accepted** |

## Conventions

- One decision per ADR.
- Each ADR states context, decision, consequences, alternatives, and approval requirement.
- Decisions are immutable once accepted; a change creates a new ADR that supersedes the old one.
- The system architecture document (`docs/04-system-architecture.md`) links to each ADR.
