# ADR-0012: Environments, Configuration, and Secrets

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Engineering Lead, Operations |
| Related | `docs/04` §15 |

## Context

The system handles payment credentials, personal data, and booking records. Configuration must be reproducible, secrets must never enter source control, and production must be distinguishable from staging — especially because payments are sandbox-only.

## Decision

### Environments

| Environment | Database | Payment | Purpose |
| --- | --- | --- | --- |
| Local | MongoDB single-node replica set (Docker) | SSLCOMMERZ sandbox | Development |
| CI | Ephemeral MongoDB replica set | Mock adapter | Automated tests |
| Staging | Managed MongoDB replica set | SSLCOMMERZ sandbox | Pre-release verification |
| Production | Managed MongoDB replica set + backups | SSLCOMMERZ sandbox (per decision) | Live service |

A **replica set is mandatory in every environment**, including local, because booking confirmation uses multi-document transactions. A standalone `mongod` cannot satisfy the transaction requirement.

### Configuration

- All configuration via environment variables.
- A schema validates configuration at startup; the process fails fast on invalid or missing values.
- Business policy values (hold TTL, cut-offs, fees) are configuration, never code.
- Feature flags gate unfinished capabilities.

### Secrets

- Stored in a managed secret store.
- Never in source, images, logs, or client bundles.
- Rotated on a defined schedule.
- Gateway credentials are scoped to sandbox.

### Deployment

- Immutable container images.
- **Forward-only index and validator migrations** applied before deploy; MongoDB has no schema migrations, so these are versioned scripts.
- Rolling or blue/green deployment with health checks.
- Automated backups consistent with the replica set; periodic restore drills.

### Guardrails

- Startup rejects non-sandbox payment configuration.
- Startup rejects live credential patterns.
- Production requires explicit approval to deploy.

## Consequences

### Positive

- Reproducible environments.
- No credential leakage through source or logs.
- Safe payment posture by default.
- Recoverable data.

### Negative

- Additional operational setup.
- Secret rotation requires coordination.

### Risks

- **Misconfigured production.** Mitigation: startup validation and deployment gates.
- **Secret sprawl.** Mitigation: central store and access review.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| Config files committed to the repository | Leaks secrets and diverges between environments. |
| Environment variables without schema validation | Fails late, often in production. |
| A single shared environment | Destroys the safety boundary between testing and live data. |
| Manual deployments | Not reproducible and error-prone. |

## Approval required

Confirm the environment model, hosting target, and secret store.
