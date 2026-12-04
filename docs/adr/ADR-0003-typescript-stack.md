# ADR-0003: TypeScript Stack (Next.js + Express)

| Field | Value |
| --- | --- |
| Status | **Accepted** (confirmed 2026-12-04) |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead |
| Related | `docs/04` §6, §9; ADR-0004 |

## Context

The project requires readable, type-safe, reusable code (`AGENTS.md`), a maintainable modular backend, and a frontend capable of accessible, SEO-friendly search pages. The team benefits from a single language across the stack and has an existing Express codebase.

## Decision

Use **TypeScript end-to-end**:

| Layer | Choice |
| --- | --- |
| Frontend | Next.js (React) with TypeScript |
| Backend | Express 5 with TypeScript |
| Authentication | Better Auth in the Next.js application; JWT Bearer verification in Express (ADR-0004) |
| Validation | Zod schemas at each application boundary |
| Data access | Official MongoDB Node.js driver; no ORM |
| Testing | Vitest, Supertest, Testcontainers (MongoDB replica set) |

Next.js is used **as a frontend only**. It hosts the Better Auth endpoints and renders the UI; it must not host booking, inventory, payment, or administration business logic and must not bypass the Express API.

Express follows the repository's existing `api/src/modules/<module>/` convention: `route` → `controller` → `service` → `model`. Modules expose application services; other modules never query another module's collections directly.

**No ORM.** The inventory critical path depends on explicit multi-document transactions, conditional `findOneAndUpdate` filters, and partial unique indexes. An ORM would obscure those semantics.

## Consequences

### Positive

- One language, one type system, and one package manager style across both applications.
- Express is already the implemented backend and keeps the operational footprint small.
- The official MongoDB driver exposes transactions and index behaviour directly.
- Better Auth removes bespoke credential and session code from the frontend.

### Negative

- Express provides fewer framework-level guardrails than NestJS; module boundaries must be enforced by convention and review.
- Two deployables must agree on the public API contract and the JWT trust configuration.
- Type sharing across applications is manual until a shared package is approved.

## Alternatives considered

- **NestJS** — stronger built-in modularity and dependency injection, but the implemented backend is Express and migrating would add abstraction without a current requirement.
- **Vite SPA** — simpler client build, but weaker first paint and SEO for public search pages.
- **Separate authentication service** — unnecessary for the current scale; Better Auth already runs beside the frontend.

## Approval

Accepted and binding. Any change to the language, frontend framework, backend framework, or authentication boundary requires a superseding ADR.
