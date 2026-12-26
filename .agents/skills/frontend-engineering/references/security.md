# Frontend Security Hygiene

## Contents
- XSS prevention
- Sanitization and CSP
- Safe links and navigation
- Secrets in client bundles
- Decision table
- Stop and rules
- Checklist

Scope: client-side web UI code. Repository-wide credentials, dependency CVEs, and supply chain audits belong to `security-ops`; extension-specific hardening lives in `browser-extension`.

## XSS prevention

Never inject untrusted strings into HTML sinks: `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, React `dangerouslySetInnerHTML`, Vue `v-html`, or template-string HTML builders. Use `textContent`, DOM creation APIs (`createElement`, `replaceChildren`), and framework text interpolation.

```js
// Wrong: page or API text becomes markup
container.innerHTML = "<p>" + user.bio + "</p>";

// Right: text node only
const p = document.createElement("p");
p.textContent = user.bio;
container.replaceChildren(p);
```

- Treat all external input as untrusted: URL params, search queries, API data, uploaded files, page DOM read by content scripts, postMessage payloads, and translated strings.
- Validate `origin`, `source`, and payload shape for `postMessage` and custom events before acting.
- If rich HTML is unavoidable, sanitize it strictly with a battle-tested HTML sanitizer, allow-list tags and attributes, and never concatenate untrusted fragments around sanitized output.
- Enforce a restrictive Content-Security-Policy. Prefer HTTP headers; if a meta tag is the only option, put it early in `<head>`. Block inline/remote scripts where possible, restrict `object-src 'none'`, set `base-uri 'self'`, and avoid `unsafe-eval` / `unsafe-inline` in script directives.

```html
<meta http-equiv="Content-Security-Policy"
      content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'">
```

- Sanitization does not replace output encoding or CSP; use both where risk warrants it.
- Do not relax CSP to make a dependency work. Bundle local code or replace the dependency.

## Safe links and navigation

- Validate URL protocols for user-supplied `href` and `src`. Allow only expected schemes (typically `https:`, `mailto:`, `tel:`, and same-origin relative paths); reject `javascript:`, `data:`, and `vbscript:` before rendering.
- Use `rel="noopener noreferrer"` on external links that open with `target="_blank"`.
- Prefer navigation via normal `<a href>`; avoid `window.open` with untrusted URLs and never pass untrusted data to `eval`, `new Function`, `setTimeout(string)`, or dynamic `import()`.
- Never render an untrusted URL directly in CSS `url()` or inline style values.

```js
const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

export function safeHref(raw) {
  if (typeof raw !== "string") return null;
  try {
    const url = new URL(raw, window.location.origin);
    return SAFE_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
```

```tsx
<a href={safeHref(externalUrl) ?? undefined} target="_blank" rel="noopener noreferrer">
  Documentation
</a>
```

## Sanitization and CSP

- Keep a single sanitization boundary on the server or in a dedicated helper; do not rely on client-only filtering, since attackers can call APIs directly.
- Server Actions, Route Handlers, and API routes are public endpoints: authenticate, authorize, and validate input inside each handler; never trust IDs, roles, prices, or totals sent by the client.
- Serve HTTPS-only cookies with `Secure`, `HttpOnly`, and `SameSite`; store auth tokens in `HttpOnly` cookies rather than `localStorage` when the session model allows.
- Keep dependencies patched; dependency and secret scanning belong to `security-ops`.

## Secrets in client bundles

- Never expose private API keys, database credentials, signing secrets, or service-role tokens in frontend environment variables, client code, source maps, or static config.
- Only variables explicitly intended for the browser may carry a framework's public prefix (for example `VITE_`, `NEXT_PUBLIC_`, or `PUBLIC_`); treat all of them as public.
- Mark server-only modules so an accidental client import fails the build (`import "server-only"` where supported).
- Proxy privileged calls through your backend; never call a provider with a secret from the browser.
- Scan diffs for secrets and env leaks before release.

## Decision table

| Risk | Required control |
|---|---|
| `innerHTML` / `dangerouslySetInnerHTML` with API or user text | Replace with text nodes or DOM builders; if rich HTML is required, sanitize with an allow-list and CSP |
| User-supplied link URL | Parse with `new URL`, allow-list protocols, reject `javascript:` / `data:` |
| External `target="_blank"` link | `rel="noopener noreferrer"` |
| Inline script or remote script in CSP | Remove or bundle locally; no `unsafe-inline`/`unsafe-eval` |
| Private key in `NEXT_PUBLIC_*` / `VITE_*` | Remove from client env; move call to backend |
| Server Action mutating data | Auth, authorize, validate input inside the action |
| postMessage event from page/window | Validate origin, source, and payload shape |
| Rich text from a CMS or translation | Sanitize server-side and render through a safe component |
| Token in `localStorage` | Prefer `HttpOnly` cookie; if not possible, document the risk and mitigate XSS aggressively |

## Stop

- Untrusted input reaches an HTML sink, dynamic code execution, or an unvalidated URL.
- A private secret or server-only value appears in client code, build output, or a public env variable.
- CSP is relaxed (`unsafe-eval`, `unsafe-inline` scripts, remote script hosts) to make a feature load.
- An external `_blank` link lacks `noopener noreferrer` or a user-supplied href lacks protocol validation.

## Rules

- Text by default; sanitized allow-listed HTML only when unavoidable.
- Authenticate and authorize every server endpoint and action; client checks are UX only.
- Protocol-validate every untrusted URL before navigation or rendering.
- Keep secrets server-side; public env prefixes are public.
- Do not log tokens, passwords, or PII in client errors or telemetry.
- Hand dependency/supply-chain audits to `security-ops` and extension CSP rules to `browser-extension`.

## Checklist

- [ ] No untrusted string reaches `innerHTML`, `dangerouslySetInnerHTML`, `v-html`, or string HTML.
- [ ] Rich HTML, if any, is strictly sanitized with an allow-list.
- [ ] Content-Security-Policy is restrictive and blocks unsafe script sources.
- [ ] User-supplied URLs validate allowed protocols; external `_blank` links use `noopener noreferrer`.
- [ ] Server actions and routes authenticate, authorize, and validate input.
- [ ] No secrets, private keys, or server-only env values appear in client bundles.
- [ ] auth cookies are `HttpOnly`, `Secure`, and `SameSite` where applicable.
- [ ] postMessage and custom events validate origin, source, and shape.
