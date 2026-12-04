# ADR-0004: Authentication with Better Auth and JWT

| Field | Value |
| --- | --- |
| Status | **Accepted** (confirmed 2026-12-04) |
| Date | 2026-11-29 |
| Deciders | Product Owner, Engineering Lead, Security |
| Supersedes | Earlier proposal for opaque server-side sessions issued by the API |
| Related | ADR-0003, `docs/04` §9, `NFR-301`–`NFR-308` |

## Context

Users authenticate before managing bookings or administration. The frontend is a Next.js application; the backend is an Express API. Authentication must be implemented once, must not rely on the Express API trusting a browser cookie, and must allow Express to authorise requests independently.

The confirmed architecture uses **Better Auth** in the Next.js application and **JWT Bearer** verification in Express. This ADR replaces the earlier proposal in which Express issued opaque session cookies and performed all authentication itself.

## Decision

### Authentication ownership

- **Better Auth** runs in the Next.js application at `/api/auth/*` and owns registration, sign-in, social sign-in, password recovery, session storage, and session revocation.
- Better Auth stores its collections in the shared MongoDB database (`user`, `session`, `account`, `verification`, and the JWT plugin's `jwks` collection).
- Express does **not** implement registration, login, logout, password reset, or session issuance.

### Token issuance

- The Better Auth **JWT plugin** is enabled in `web/src/lib/auth.ts`.
- The plugin signs short-lived JWTs with an asymmetric key pair. The default algorithm is **EdDSA (Ed25519)**; the key pair is generated and stored by the plugin in the `jwks` collection.
- The public keys are exposed at `/api/auth/jwks`. No shared JWT secret is configured in either application.
- The default token lifetime is **15 minutes** (`jwt.expirationTime`), configurable through the plugin. The longer Better Auth session lifetime governs when the user must sign in again.
- The default issuer and audience are the Better Auth base URL origin. They may be set explicitly through `jwt.issuer` and `jwt.audience`; Express must verify the same values.
- A client obtains a token from `GET /api/auth/token` (session cookie required) or from the `set-auth-jwt` response header that Better Auth adds to `get-session` responses.

### Token transport and verification

- The frontend sends `Authorization: Bearer <token>` to the Express API.
- Express verifies the token independently on every protected request:
  - signature, using the public key selected by the token's `kid` from the Better Auth JWKS endpoint;
  - `iss` and `aud`, matching the configured Better Auth issuer and audience;
  - `exp` (and `nbf` when present), using the server clock with a small tolerance.
- Express extracts the user id from `sub` and the role from the token payload. It does not call Better Auth on every request.
- The Express API is **Bearer-only**. It does not accept the Better Auth session cookie as an authentication credential and therefore does not implement cookie-based CSRF handling for its own endpoints.
- CORS on Express allows only the configured frontend origin and the `Authorization` and `Content-Type` headers.

### Authorisation

- Express enforces role authorisation server-side, deny-by-default.
- The implemented role set is `PASSENGER`, `OPERATOR`, and `ADMIN`. The broader role matrix in `docs/02` remains proposed and is not implemented.
- Sensitive administration operations — including user listing, user search, and role updates — run in Express. Next.js API routes must not duplicate them.
- The API blocks a user from changing their own role and uses a transactional guard to prevent concurrent requests from removing the last administrator.

### Revocation and token lifetime

- Better Auth revokes the session immediately on sign-out or compromise; the user can no longer obtain a new token.
- An already-issued JWT remains valid until it expires. The short token lifetime bounds this window. Compromise response may additionally rotate the JWT signing key, which invalidates outstanding tokens.
- Tokens are never logged, stored in `localStorage`, or placed in URLs.

## Consequences

### Positive

- One authentication implementation, owned by a maintained library.
- Express remains stateless and verifies tokens without a database round-trip.
- Asymmetric keys avoid distributing a signing secret to Express.
- Administration logic lives in the backend that enforces it.

### Negative

- Revocation is bounded by the JWT lifetime rather than immediate for already-issued tokens.
- Express depends on the availability and key rotation behaviour of the Better Auth JWKS endpoint; keys are cached to reduce coupling.
- Two applications must agree on issuer, audience, and clock handling.
- The default Better Auth JWT payload contains user profile fields. Tokens must be treated as sensitive and excluded from logs.

## Alternatives considered

- **Opaque session cookie verified by Express** — immediate revocation, but requires Express to own or proxy session validation and couples every request to session storage. Rejected in favour of the confirmed JWT architecture.
- **Symmetric HS256 token with a shared secret** — simpler, but distributes a signing secret and prevents independent public-key verification. Rejected.
- **Calling Better Auth on every API request** — immediate revocation, but adds a network hop and a hard runtime dependency to every request. Rejected.

## Approval

Accepted and binding. Changes to token issuance, signing algorithm, verification rules, or the authentication boundary require a superseding ADR.
