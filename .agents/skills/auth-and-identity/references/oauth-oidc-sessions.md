# OAuth 2.1, OIDC, Sessions, Passkeys, and Authorization

Concise implementation baseline for modern authentication, session management, and multi-tenant authorization.

## OAuth 2.1 and OIDC Rules

- **Mandatory PKCE (`S256`)**: Required for all Authorization Code clients (public and confidential). Reject `plain` in production.
- **Exact Redirect URI Matching**: Never allow wildcards or open redirect query parameters in `redirect_uri`.
- **Forbidden Legacy Flows**: Do not implement Implicit (`response_type=token`) or Password (`grant_type=password`) grants.
- **OIDC ID Token Validation**: Verify signature via IdP JWKS (pin allowed `alg` values, reject `none` and HS/RS confusion), then check `iss`, `aud`, `exp`, `iat`, and `nonce`.

## JWT vs Opaque Sessions

| Dimension | Opaque Session Cookie | Short-Lived JWT + Rotating Refresh |
|---|---|---|
| Instant revocation | Trivial (delete Redis/DB row) | Requires short TTL (5-15m) + refresh revocation |
| XSS blast radius | Cookie unreadable via `HttpOnly` | High if stored in JS-accessible storage |
| CSRF protection | `SameSite=Lax` + Origin/CSRF token on mutations | Not needed when sent in `Authorization` header |
| Best fit | Browser apps (SSR, SPA + BFF) | Mobile apps, CLIs, M2M microservices |

```ts
// Cookie baseline for opaque sessions or BFF
res.cookie("__Host-sid", sessionId, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 1000 * 60 * 60 * 24 * 7,
});
```

Use the `__Host-` prefix (`Secure`, `Path=/`, no `Domain`) to prevent subdomain cookie tossing.

## Refresh Token Rotation and Reuse Detection

1. Issue each login a `family_id` and store only a SHA-256 hash of the refresh token in the database.
2. On refresh, mark the old token `used`, issue a new token in the same `family_id`, and return a fresh short-lived access token.
3. If a `used` token is presented again, revoke **all** tokens in that `family_id` immediately and log a security event.

## Passkeys / WebAuthn Essentials

- Generate a random >=32-byte single-use `challenge` server-side with short TTL (2-5 min) and delete it after verification.
- Verify `clientDataJSON.type` (`webauthn.create` or `webauthn.get`), exact `origin`, and `rpIdHash` matching your domain.
- Store `credentialId`, encoded `publicKey`, `transports`, and `signCount`; flag cloned authenticators if a non-zero `signCount` stops advancing.
- Always pair Passkeys with an account-recovery path (backup passkey, recovery codes, or verified IdP fallback).

## RBAC, ABAC, and Multi-Tenant Isolation

- **Default Deny**: Missing permission mapping or unknown role rejects with `403 Forbidden`.
- **RBAC vs ABAC**: Use RBAC for role-to-permission matrices (`billing:write`); add ABAC/ReBAC when access depends on resource attributes (`doc.ownerId === principal.sub` or `doc.tenantId === principal.tenantId`).
- **Tenant Binding**: Extract `tenantId` solely from the verified session/token (or verified membership lookup for tenant-switch routes). Never trust `X-Tenant-Id` or body `tenantId` without verifying membership.
- **Defense in Depth**: Combine application-layer tenant scoping with database Row-Level Security (`SET LOCAL app.tenant_id = ...`) so an unguarded query cannot leak cross-tenant rows.
