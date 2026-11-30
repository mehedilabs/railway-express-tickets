# ADR-0004: Server-Side Session Authentication

| Field | Value |
| --- | --- |
| Status | **Proposed — requires approval** |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead, Security |
| Related | `docs/04` §9, `NFR-301`–`NFR-308` |

## Context

Users must authenticate to manage bookings, while guests may book under a policy still pending (`Q-08`). Sessions must be revocable, resistant to CSRF and hijacking, and simple to reason about. The frontend and API share a trust domain.

## Decision

Use **server-side sessions**:

- Opaque session token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie.
- Session records stored in a MongoDB `sessions` collection with a unique `tokenHash` index (Redis may replace this later without changing the contract).
- Argon2id password hashing with tuned parameters.
- Short idle timeout plus an absolute maximum lifetime.
- Immediate server-side revocation on logout or compromise.
- CSRF protection via `SameSite` plus a double-submit token on state-changing requests.
- Rate limiting on login, registration, reset, and payment initiation.
- TOTP MFA recommended for administrative roles.

## Consequences

### Positive

- Revocation is immediate and reliable.
- No sensitive data in client-side tokens.
- Simple mental model; no refresh-token dance.
- Easy to audit active sessions.

### Negative

- Every authenticated request touches session storage (mitigated by indexing and pooling).
- Horizontal scaling requires shared session storage (satisfied by the database).

### Risks

- **Session store as a bottleneck.** Mitigation: indexed lookups, connection pooling, Redis later if needed.
- **CSRF misconfiguration.** Mitigation: framework-level CSRF middleware and tests.

## Alternatives considered

| Alternative | Reason rejected |
| --- | --- |
| JWT access tokens | Revocation is hard; logout and compromise handling become complex; token bloat. |
| JWT + refresh tokens | Adds complexity without benefit at this scale. |
| Third-party identity provider | Not required; adds a dependency and vendor risk. |

## Approval required

Confirm session-based authentication and the session storage choice.
