# ADR-0003: TypeScript Stack (Next.js + NestJS)

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead |
| Related | `docs/04` §6 |

## Context

The project requires readable, type-safe, reusable code (`AGENTS.md`), a maintainable modular backend, and a frontend capable of accessible, SEO-friendly search pages. The team benefits from a single language across the stack.

## Decision

Use **TypeScript end-to-end**:

| Layer | Choice |
| --- | --- |
| Frontend | Next.js (React) with TypeScript |
| Backend | NestJS with TypeScript |
| Validation | Zod schemas shared between client and server |
| Data access | Official MongoDB Node.js driver; no ORM |
| Testing | Vitest, Supertest, Testcontainers (MongoDB replica set) |

Next.js is used **as a frontend only**; it must not host business logic or bypass the API.

**No ORM.** The inventory critical path depends on explicit multi-document transactions, conditional `findOneAndUpdate` filters, and partial unique indexes. An ORM would obscure exactly the semantics that make `INV-04` correct. Repositories wrap the driver and return domain types; Zod validates at the boundary and MongoDB `$jsonSchema` validates at rest.

## Consequences

### Positive

- One language reduces context switching and enables shared types.
- NestJS enforces modular structure, dependency injection, guards, and validation.
- Zod provides a single validation source of truth.
- The native driver exposes transactions, indexes, and update operators directly.
- Large ecosystem and hiring pool.

### Negative

- Node.js is weaker for CPU-bound workloads (not relevant here).
- NestJS introduces abstraction and a learning curve.
- Without an ORM, mapping and query code is explicit and must be disciplined.

### Risks

- **Framework lock-in.** Mitigation: domain logic is framework-agnostic; NestJS is an adapter layer.
- **Driver misuse.** Mitigation: repository layer, code review, and integration tests against a real replica set.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Python (FastAPI + React) | Strong, but splits languages and weakens end-to-end type safety. |
| Java (Spring Boot) | Excellent transactions, but heavier iteration and more ceremony for this team size. |
| Go backend | Fast, but weaker domain/ORM ergonomics and more boilerplate. |
| Vite SPA frontend | Simpler, but weaker first paint and SEO for public search pages. |
| Prisma / Mongoose ORM | Hides transaction and index semantics on the inventory path; rejected. |

## Approval required

Confirm the stack, and separately confirm the native-driver (no ORM) decision.
