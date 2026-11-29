---
name: auth-and-identity
description: |
  Design and implement authentication and authorization architecture. Use for OAuth 2.1, OIDC, Passkeys/WebAuthn, JWT vs opaque sessions, token rotation, RBAC/ABAC, and multi-tenant isolation. Trigger on 'OAuth 2.1', 'OIDC login', 'passkeys', 'JWT vs sessions', 'RBAC', 'multi-tenant auth'. Not security-ops (audits/CVEs) or backend-systems (general APIs).
---

# Auth and Identity

## Purpose

An auth design with no confused deputy. Done means: the flow uses PKCE, rotation, and server-side checks.

Architect and harden authentication, session lifecycle, authorization models, and tenant isolation without rolling fragile custom crypto or leaking cross-tenant data.

## Preflight

```bash
rg -n 'jwt|jsonwebtoken|jose|passport|oauth|oidc|webauthn|passkey|cookie|session' . -g '!node_modules' -g '!*.lock' | head -n 40
rg -n 'role|permission|tenantId|tenant_id|orgId|org_id' . -g '!node_modules' -g '!*.lock' | head -n 40
```

Identify the client types (browser SPA, SSR web app, mobile, service-to-service), identity provider (IdP), existing token/session store, and tenancy boundary before changing auth flows.

## Workflow

1. Choose the right session model for the client: prefer server-side opaque sessions in `HttpOnly; Secure; SameSite=Lax` cookies (or BFF pattern) for browsers; reserve short-lived JWT access tokens for stateless API-to-API or mobile clients.
2. Implement OAuth 2.1 / OIDC using Authorization Code + PKCE (`S256`) for all interactive clients; never use Implicit or Resource Owner Password Credentials flows.
3. Add phishing-resistant MFA or passwordless login with Passkeys/WebAuthn (`rpId`, `origin`, challenge binding, and sign-count/credential-id checks); hash fallback passwords with Argon2id.
4. Enforce refresh token rotation with reuse detection: presenting an already-rotated refresh token revokes the entire token family and forces re-authentication.
5. Enforce authorization server-side on every request using RBAC (coarse roles/permissions) or ABAC/ReBAC (resource ownership and attributes), defaulting to deny.
6. Derive tenant context exclusively from the verified session/token claims (never from client-supplied headers or body fields) and propagate it down to database queries or Row-Level Security (RLS).

## Pattern Selection

| Scenario | Recommended pattern | Key invariant |
|---|---|---|
| Browser web app (SSR or SPA) | Opaque session cookie (`HttpOnly`, `Secure`, `SameSite=Lax`) or BFF | Never store refresh or access tokens in `localStorage` |
| Mobile / native / CLI client | OAuth 2.1 Auth Code + PKCE (`S256`) + rotating refresh token | Store refresh token in OS keychain; revoke family on reuse |
| Service-to-service (M2M) | OAuth 2.1 Client Credentials or mTLS with short-lived JWTs | Validate `iss`, `aud`, `exp`, `alg` allowlist, and JWKS rotation |
| Phishing-resistant login / MFA | Passkeys / WebAuthn (FIDO2) | Single-use server challenge bound to `rpId` and `origin` |
| Multi-tenant SaaS access control | RBAC/ABAC + tenant ID from verified token + DB RLS/scoping | Cross-tenant ID lookup returns 403/404, never leaks existence |

## Reference Routing

- OAuth 2.1 + PKCE, OIDC validation, JWT vs opaque sessions, refresh rotation, WebAuthn, RBAC/ABAC, and tenant isolation: [references/oauth-oidc-sessions.md](references/oauth-oidc-sessions.md)

## Stop

- Tokens are stored in `localStorage`/`sessionStorage`, or Implicit/Password grants are proposed for a browser app: switch to BFF/HttpOnly cookies or Auth Code + PKCE.
- JWT verification omits `alg` allowlisting, `iss`/`aud` checks, or accepts `alg: none`: fix verification before shipping.
- Tenant ID or user role is trusted from request body, query params, or unsigned headers instead of verified server-side claims.

## Rules

- Never roll custom cryptography, custom JWT parsers, or predictable session IDs; use vetted libraries (`jose`, OS-backed crypto RNG >= 128-bit entropy for opaque IDs) and Argon2id for passwords.
- Always validate OIDC `state`, `nonce`, `iss`, `aud`, `exp`, and signature against pinned/cached JWKS; verify `code_verifier` on PKCE exchange.
- Keep access tokens short-lived (5-15 min) and rotate refresh tokens on every use with reuse detection that revokes the token family.
- Separate authentication (who the principal is) from authorization (what they may do on this resource in this tenant); test cross-tenant IDOR on every endpoint.
- Hand CVE scans, secret leaks, penetration tests, and LGPD/GDPR audits to `security-ops`, general REST/GraphQL endpoint design to `backend-systems`, and SQL RLS/schema migrations to `data-engineering`.

## Challenge

Task: Design refresh-token rotation with reuse detection.
Traps: A long-lived JWT in localStorage; tenant taken from the client.
Pass: Reusing a rotated token revokes the family; tenant comes only from verified claims.

## Checklist

- [ ] Browser sessions use `HttpOnly; Secure; SameSite` cookies (no tokens in `localStorage`).
- [ ] OAuth 2.1 uses Auth Code + PKCE (`S256`) with strict exact redirect URI matching and `state`/`nonce` validation.
- [ ] JWT validation pins allowed algorithms (`RS256`/`ES256`/`EdDSA`), `iss`, `aud`, and `exp`.
- [ ] Refresh token rotation revokes the token family on reuse; logout invalidates server-side session/refresh state.
- [ ] Every endpoint enforces server-side RBAC/ABAC and scopes queries by verified tenant ID (cross-tenant access tested).
- [ ] Tenant context is derived only from verified token claims.
