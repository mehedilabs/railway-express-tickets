# ADR-0001: Modular Monolith Architecture

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead |
| Related | `docs/04` §1, §5 |

## Context

The Railway Ticket Booking System must guarantee transactional consistency across seat inventory, bookings, and payments (`INV-04`, `INV-05`, `INV-08`, `INV-12`). The team is small, delivery is staged (`AGENTS.md`), and the first release is a single coherent booking slice (`docs/02` §6).

The architecture must support correct concurrency behaviour without imposing operational overhead that the team cannot sustain.

## Decision

Build a **modular monolith**: one deployable backend, internally divided into bounded modules (Identity, Catalogue, Inventory, Booking, Payment, Ticketing, Refund, Support, Administration, Notification, Audit), each layered as domain → application → infrastructure → interface. A separate frontend application consumes the backend over HTTP.

Modules communicate through application-service interfaces and domain events published via a transactional outbox (ADR-0009). Cross-module database access is forbidden.

## Consequences

### Positive

- A single ACID transaction can cover inventory, booking, and payment state.
- One deployable simplifies local development, CI, and operations.
- One trace and one request path improve debuggability.
- Module seams preserve the option to extract services later.
- Matches team size and staged delivery.

### Negative

- A defect can affect the whole system.
- Scaling is coarse-grained (whole application).
- Module boundaries must be enforced by discipline and tooling, or the monolith will erode.

### Risks

- **Boundary erosion.** Mitigation: explicit module interfaces, dependency linting, code review, and no shared collections across modules.
- **Future scaling pressure.** Mitigation: extraction seams are the module boundaries; a module can be split without redesigning the domain.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Microservices | Distributed transactions for seat inventory are high-risk and operationally expensive for this team size. |
| Serverless functions | Cold starts and connection limits harm transactional booking; long-running jobs are awkward. |
| Single full-stack framework | Blurs responsibilities, couples deployment, complicates RBAC and transaction boundaries. |
| Event-sourced core | Complexity not justified by current requirements. |

## Approval required

Confirm the modular-monolith style before implementation begins.
