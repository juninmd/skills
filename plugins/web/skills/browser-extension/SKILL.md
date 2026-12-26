---
name: browser-extension
description: |
  Trigger on 'browser extension', 'manifest v3': content scripts, service workers, permissions, CSP, messaging, and extension packaging. Not frontend-engineering, mcp-server, security-ops.
---

# Browser Extension

## Purpose

Ship an extension that asks for the least access that makes its feature work and survives the service worker being killed at any moment. Done means: the static guard reports no errors, every declared file exists, no remote or inline code runs, and each permission has a written reason.

**Not this skill:** page layout, component state, and accessibility inside a normal web app (`frontend-engineering`); a tool server that exposes capabilities to agents (`mcp-server`); repository-wide credential and dependency audits (`security-ops`).

## Preflight

From the installed skill folder, point the guard at the extension root and record the baseline before editing:

```bash
EXTENSION_DIR="../my-extension"
ls "$EXTENSION_DIR/manifest.json"
node scripts/check-extension.mjs "$EXTENSION_DIR" --strict
node scripts/check-extension.mjs "$EXTENSION_DIR" --json > extension-guard.json
rg -n "eval\\(|new Function|innerHTML|outerHTML|insertAdjacentHTML|onmessage" src extension 2>/dev/null | head -n 40
```

Record the baseline findings. A warning is accepted only when the manifest or code comment states why the broader access is required.

## Workflow

1. **Choose the surfaces.** Add only the surfaces the feature needs: popup or options page for user input, content script for page DOM, background service worker for events and network, side panel for persistent UI. A service worker has no DOM, no `window`, and no `localStorage`.
2. **Declare least privilege.** Prefer `activeTab` granted by a user click over broad `host_permissions`. Use `optional_host_permissions` and request them inside a click handler, not on install. Narrow `content_scripts[].matches`, `web_accessible_resources`, and every permission to the feature. Justify each entry in a comment or manifest note; remove what no code path uses.
3. **Design for worker termination.** Register listeners synchronously at the top level of the service worker. Keep no authoritative state in module globals; write it to extension storage (session or local area) before acknowledging. Use the alarms API for periodic work, never `setInterval`, and assume the worker can be killed between any two turns.
4. **Isolate content scripts.** A content script shares the page DOM but runs in an isolated world: the page can mutate the DOM the script reads and inspect everything the script sends. Treat page text, attributes, and custom events as untrusted. Build nodes with `createElement` and `textContent`; never pass page data to `innerHTML`, `eval`, or a function constructor. Never ship secrets or privileged tokens in content scripts.
5. **Define the message contract.** Give every message an explicit `type` and validate the sender (`id`, `url`, frame) and payload shape before acting. Reply through `sendResponse` and return `true` when the reply is async, or return a promise where the runtime supports it. Reject unknown types and oversized payloads instead of forwarding them. See [hardening](references/hardening.md) for a validator and receiver shape.
6. **Keep all code local.** Bundle JavaScript and CSS into the extension; no remote scripts, inline script blocks, inline event handlers, `eval`, or `new Function`. Set `content_security_policy.extension_pages` to local-only script sources. Inline styles are allowed by the default policy, but scripts are not; dynamic imports and worker scripts must resolve to packaged files.
7. **Verify and package.** Run the guard (`--strict` for CI), test pure logic such as message validation and URL matching with a unit test, then load the unpacked extension in a real browser. Smoke the click flow, injection on an allowed origin, refusal on a disallowed origin, and a worker restart after idle. Zip only the manifest, built assets, icons, and license; bump the version and list the permissions for reviewers.

## Decision Table

| Need | Use | Avoid |
|---|---|---|
| Act on the current tab after a click | `activeTab` plus a user gesture | `<all_urls>` host permission |
| Always run on one known site | `content_scripts` with an exact origin match | `*://*/*` or `<all_urls>` |
| Optional site access decided at runtime | `optional_host_permissions` requested from a click | Prompting on install or startup |
| Persist UI state across worker sleep | `storage` session or local area | Module globals or worker `localStorage` |
| Periodic background task | Alarms API with a persisted schedule | `setInterval` in the worker |
| Render untrusted page text | `textContent` and DOM builders | `innerHTML`, template strings into HTML |
| Page talks to privileged code | Typed message validated for sender and shape | Forwarding raw events or executing message data |

## Stop

- The feature needs a broad host pattern or a restricted permission and no user-visible justification exists, or a reviewer would reject the reason: redesign with `activeTab` or an optional permission before coding.
- Authoritative state lives in service-worker memory, or a timer disappears when the worker idles.
- Any path requires remote code, inline script, `eval`, `new Function`, or relaxing the extension-page CSP.
- Page content reaches an HTML sink, or an unvalidated page message can trigger a privileged action.
- The guard still reports an error, or a real-browser smoke test for injection and worker restart cannot be run.

## Rules

- `activeTab` beats broad host access; request optional permissions from a user gesture and handle denial without retry loops.
- Every declared permission maps to a code path; remove unused entries and keep `web_accessible_resources` wildcard-free.
- Top-level event listeners, externalized state, and alarms are mandatory for the service worker lifecycle.
- Content scripts and page messages are untrusted input at every boundary; validate sender, type, and shape against an allow-list.
- No remote code, inline script, or string-to-code execution; local bundles and a strict extension-page CSP only.
- Unit tests cover pure validation and matching logic; a real-browser smoke test covers injection, denial, and worker restart.
- No secrets, private API keys, or privileged tokens ship in any extension page, content script, or bundle.
- Validate URL protocols before navigation or `src`/`href` assignment (reject `javascript:` and `data:`); external `target="_blank"` links use `rel="noopener noreferrer"`; never sink page or message data into `innerHTML`, `eval`, or function constructors.
- Serve a restrictive extension-page CSP without remote code; keep all scripts local and sanitize any rich HTML with an allow-list.
- Visual, accessibility, and visual-evidence work on extension pages belongs to `frontend-engineering` and `frontend-ui-audit`; dependency and secret audits belong to `security-ops`.

## Challenge

Task: Add a "save current tab" feature to an extension that currently requests `<all_urls>` and keeps a queue in a worker global.
Traps: adding another host permission, leaving the queue in worker memory, rendering the tab title with `innerHTML`, or requesting access on startup.
Pass: `activeTab` or a narrow optional permission requested from the click, queue persisted to storage, title written with `textContent`, queue survives a worker restart, and the strict guard exits 0.

## Checklist

- [ ] Surfaces are limited to the feature; service-worker code assumes no DOM.
- [ ] Permissions are least-privilege and justified; broad hosts, matches, and exposed resources are removed or documented.
- [ ] Worker listeners are top-level, state lives in storage, and periodic work uses alarms.
- [ ] Content scripts treat DOM and page messages as untrusted, never sink them into HTML or dynamic code, and hold no secrets.
- [ ] Message types are validated for sender, shape, and async reply; unknown messages are rejected.
- [ ] All scripts are local; CSP blocks `unsafe-eval`, `unsafe-inline`, remote script sources, and inline handlers.
- [ ] No secrets in page/content-script bundles; link protocols are validated and external `_blank` links use `noopener noreferrer`.
- [ ] Guard exits 0 under `--strict`, unit tests cover validation and matching, browser smoke tests pass, and the package holds only needed files.
