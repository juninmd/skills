# Hardening Checklist

## Contents

- [Permissions and Host Access](#permissions-and-host-access)
- [Extension-Page CSP](#extension-page-csp)
- [Service Worker Lifecycle](#service-worker-lifecycle)
- [Message Validation](#message-validation)
- [Content Script DOM Safety](#content-script-dom-safety)
- [Extension-Page Security](#extension-page-security)
- [Real-Browser Verification](#real-browser-verification)

## Permissions and Host Access

| Declaration | Grants | Prefer instead |
|---|---|---|
| `activeTab` | Temporary access after a user gesture | Broad `host_permissions` for click-driven features |
| `host_permissions` | Fetch and script access on matching origins | Narrow multi-origin list or optional request |
| `optional_host_permissions` | Patterns requested at runtime | Request inside a user gesture; handle refusal |
| `permissions` | Privileged APIs such as storage or alarms | Only APIs with a live code path |
| `web_accessible_resources` | Page-accessible packaged files | Exact files and exact page origins |
| `debugger`, `nativeMessaging`, `proxy`, `management`, `cookies` | High-impact capabilities | Avoid unless the core feature is impossible otherwise |

A permission that no code path calls is a review defect, not a safety margin. Keep the manifest minimal and state the feature need beside any broad entry.

## Extension-Page CSP

A local-only policy on extension pages:

```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

Rules the guard enforces:

- `'unsafe-eval'` and `'unsafe-inline'` are errors in script sources.
- Host tokens, `http:`, `https:`, `*`, `data:`, and `blob:` in script sources are errors.
- Inline `<script>` blocks, remote `<script src>`, and inline event handlers are errors.
- `eval(`, `new Function(`, and remote `importScripts(` in packaged JavaScript are errors.

Bundle third-party code into the package during build. If a WebAssembly module genuinely needs compilation relaxed, use `'wasm-unsafe-eval'` in the script sources and document why; do not loosen script loading itself.

## Service Worker Lifecycle

The worker is terminated after short idle periods and between unrelated events. Register listeners before any asynchronous work:

```js
browser.runtime.onMessage.addListener((message, sender) => {
  if (message?.type !== "queue:add") return;
  return queueAdd(message.item);
});

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "queue:drain") return drainQueue();
});
```

Persist state before replying:

```js
async function queueAdd(item) {
  const { queue = [] } = await browser.storage.local.get("queue");
  const next = [...queue, item];
  await browser.storage.local.set({ queue: next });
  return { ok: true, size: next.length };
}
```

Use `storage.session` for transient state that should clear when the browser restarts, and `storage.local` for durable state. `storage.sync` has quotas and is for small settings, not queues. Schedule work with alarms, then recover persisted work on wake instead of assuming a timer survived.

## Message Validation

Every receiver treats messages and the DOM as untrusted:

```js
const ALLOWED_TYPES = new Set(["queue:add", "queue:clear"]);

export function validateMessage(message, sender) {
  if (!message || typeof message !== "object") return null;
  if (!ALLOWED_TYPES.has(message.type)) return null;
  if (!sender?.id || sender.id !== browser.runtime.id) return null;
  if (message.type === "queue:add") {
    if (typeof message.item !== "string" || message.item.length > 512) return null;
    return { type: message.type, item: message.item };
  }
  return { type: message.type };
}
```

Reject unknown shapes with a typed error response; never pass message fields to `eval`, URL constructors without scheme checks, or HTML builders. For async responses, keep the channel open with `return true` when using `sendResponse`.

## Content Script DOM Safety

```js
const title = document.querySelector("h1")?.textContent ?? "";
const row = document.createElement("p");
row.textContent = `${title} saved`; // text node only
panel.replaceChildren(row);
```

Avoid `innerHTML`, `outerHTML`, `insertAdjacentHTML`, and attribute writes derived from page data. If a page posts custom events or `postMessage` data to the content script, validate `origin`, `source`, and shape before using it. Never place API keys, session tokens, or privileged URLs in content-script bundles.

## Extension-Page Security

- Never put private API keys, session tokens, or privileged URLs in extension pages, content scripts, or packaged bundles; only public runtime identifiers may appear client-side.
- Validate every user-supplied or page-supplied URL before assigning `href` or `src`: allow only expected protocols (`http:`, `https:`, extension-relative) and reject `javascript:`, `data:`, and `vbscript:`. Add `rel="noopener noreferrer"` to external links that use `target="_blank"`.
- Render untrusted text with `textContent` and DOM builders, never `innerHTML`, `insertAdjacentHTML`, or framework raw-HTML sinks. If rich HTML is unavoidable, sanitize it with an allow-list before rendering.
- Keep the extension-page CSP restrictive (`script-src 'self'`), ship no remote scripts, inline handlers, or string-to-code execution, and never relax CSP to load a dependency.
- Treat popup, side panel, and options pages as normal web UI for accessibility and focus: semantic buttons and labels, visible focus, 44px touch targets, and reduced-motion support belong to `frontend-engineering`.

## Real-Browser Verification

1. Load the unpacked extension with the guard clean.
2. Click the action on an allowed page and confirm the expected DOM change and message round trip.
3. Navigate to a disallowed origin and confirm injection and privileged calls are refused.
4. Open the extension's service worker inspector, terminate it, then trigger the event again; persisted state and alarms must recover.
5. Review the packaged archive for source maps, test fixtures, and files that are not needed at runtime.
