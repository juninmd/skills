# Progressive Web App (PWA) and Custom App Icons

## Contents
- When to make a web app a PWA
- Custom app icon and favicon set
- Web App Manifest
- Service Worker and caching strategies
- Update UX and cache safety
- Standalone viewport and installability
- Verification
- Decision table
- Stop and rules
- Checklist

## When to make a web app a PWA

Every installable web app benefits from a Web App Manifest, custom brand icons, and a safe Service Worker with an offline fallback. Skip aggressive offline caching on highly sensitive multi-tenant admin consoles or apps whose compliance policy forbids client-side response caching; still ship custom app icons and a manifest when installability is desired.

## Custom app icon and favicon set

Never ship a web app with the starter template's default Vite, Next.js, or framework logo. Give every web app its own cohesive icon derived from the product's brand mark:

- **`favicon.svg`**: crisp vector mark with an explicit `viewBox` and dark/light adaptation via an inline `<style>@media (prefers-color-scheme: dark) { ... }</style>`.
- **`favicon.ico`**: 32×32 fallback for legacy tabs and bookmarks.
- **`apple-touch-icon.png`**: 180×180 opaque PNG (no transparent corners; iOS fills transparency with black).
- **PWA icons**: `icon-192.png` (`192×192`, `purpose: "any"`), `icon-512.png` (`512×512`, `purpose: "any"`), and `icon-512-maskable.png` (`512×512`, `purpose: "maskable"` with the logo centered inside the inner 80% safe zone circle so OS masks never clip it).

```html
<link rel="icon" href="/favicon.ico" sizes="32x32" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/manifest.webmanifest" />
<meta name="theme-color" content="#0f172a" media="(prefers-color-scheme: dark)" />
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
```

## Web App Manifest

Serve `/manifest.webmanifest` with `Content-Type: application/manifest+json`. Always separate `"any"` and `"maskable"` icon entries — combining `"any maskable"` on one icon forces either excessive padding on desktop or clipped edges on Android.

```json
{
  "id": "/",
  "name": "App Full Name",
  "short_name": "AppName",
  "description": "One-sentence product summary.",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#0f172a",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

Keep `short_name` at 12 characters or fewer so home-screen labels do not truncate. Set `id` explicitly so changing `start_url` query parameters never breaks installed app identity.

## Service Worker and caching strategies

Prefer the framework's maintained build integration (`vite-plugin-pwa` for Vite, Serwist for Next.js) over hand-rolling cache versioning. When writing a minimal native `sw.js`, version the cache name on deploy and delete stale caches in `activate`.

| Resource type | Strategy | Why |
|---|---|---|
| HTML navigations | NetworkFirst + `/offline.html` fallback | Always delivers fresh markup and hashed chunk references when online |
| Hashed JS/CSS bundles (`/assets/*`) | CacheFirst (immutable) | Content hash guarantees uniqueness; instant repeat loads |
| Images, icons, fonts | StaleWhileRevalidate with max-entries cap | Fast paint with bounded storage growth |
| Public read-only API GETs | NetworkFirst with short timeout | Fresh data when online, last-known state offline |
| Auth, PII, mutations (`POST`/`PUT`/`DELETE`), `/api/auth/*` | NetworkOnly (never cache) | Prevents cross-user data leaks and stale session state |

## Update UX and cache safety

- Never call `self.skipWaiting()` unconditionally on install when old and new lazy chunks are incompatible; it causes mid-session `ChunkLoadError` crashes.
- Prompt the user with a non-blocking update banner/toast ("New version available — Reload") that posts `SKIP_WAITING` to the waiting worker and reloads once `controllerchange` fires.
- Clear user-scoped caches on logout (`caches.delete(...)`) so a subsequent user on a shared device never reads cached responses.
- Serve `sw.js` with `Cache-Control: no-cache` so browsers always check for worker updates on navigation.

## Standalone viewport and installability

- Style installed standalone mode cleanly with `@media (display-mode: standalone)` and respect `env(safe-area-inset-*)` plus `100dvh` (`layout-and-responsive.md`).
- Capture `beforeinstallprompt` to show a subtle, dismissible in-app install button only after the user has engaged; never hijack first load with a blocking install modal.
- Ensure every critical route renders cleanly offline (cached shell or dedicated `/offline.html` with a Retry button) and over HTTPS (`localhost` in local dev).

```css
@media (display-mode: standalone) {
  .app-header {
    padding-top: max(var(--space-3), env(safe-area-inset-top));
  }
}
```

## Verification

Verify against the **production build** served over `localhost` or HTTPS (never dev-server HMR alone):

```bash
pnpm run build
jq '{id, name, short_name, display, icons}' dist/manifest.webmanifest
ls -la dist/favicon.svg dist/apple-touch-icon.png dist/sw.js dist/icons/
```

In Chromium DevTools **Application** tab (or Playwright):
1. Confirm **Manifest** parses with zero warnings and all icon sizes load (`200`).
2. Confirm **Service Workers** registers, activates, and serves `/offline.html` (or app shell) with **Offline** toggled on.
3. Verify installability criteria pass and no default framework favicon remains.

## Decision table

| Symptom | Fix |
|---|---|
| Default Vite/Next favicon still shows in tab | Replace with custom `favicon.svg` + `favicon.ico` + `apple-touch-icon.png` |
| Android clips icon corners in launcher | Provide a dedicated `purpose: "maskable"` 512×512 PNG with 80% safe zone |
| White flash or wrong status bar color on mobile | Match `manifest.webmanifest` `theme_color`/`background_color` and `<meta name="theme-color">` |
| App breaks after deploy with missing chunk errors | Use NetworkFirst for HTML, versioned precache, and user-confirmed reload on SW update |
| Logged-out user sees previous account's data offline | Exclude auth/private APIs from SW cache and clear user caches on sign-out |
| App looks broken when launched from home screen | Add `viewport-fit=cover`, `env(safe-area-inset-*)`, and `@media (display-mode: standalone)` rules |

## Stop

- The app ships a default template/framework favicon or missing `192×192` / `512×512` icons.
- Authenticated, private, or mutating requests are cached in the Service Worker.
- `sw.js` is served with long-lived immutable caching, trapping users on an old worker.
- PWA installability or offline behavior was only assumed and never verified on the production build.

## Rules

- Every web app ships its own custom brand icon set (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `192×192`, `512×512`, and `maskable`).
- Separate `"any"` and `"maskable"` icon entries in `manifest.webmanifest`.
- Pair Service Worker caching with explicit cache limits and a safe reload prompt; never silently swap incompatible bundles mid-session.
- Hand responsive layout and safe areas to `layout-and-responsive.md`, caching security boundaries to `security-ops`, and field performance budgets to `web-vitals`.

## Checklist

- [ ] Custom brand icon set present (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `192×192`, `512×512`, and `maskable` 80% safe zone); no default framework logo left behind.
- [ ] `manifest.webmanifest` linked, valid JSON, with `id`, `name`, `short_name`, `start_url`, `display: "standalone"`, `theme_color`, `background_color`, and separate `any`/`maskable` icons.
- [ ] `<meta name="theme-color">` synced for light and dark schemes.
- [ ] Service Worker registered on production build with NetworkFirst for HTML, CacheFirst for hashed assets, offline fallback, and NetworkOnly for auth/mutations.
- [ ] Update UX prompts reload safely without breaking active sessions; user caches cleared on logout.
- [ ] Standalone viewport (`display-mode: standalone`) and safe-area insets verified on mobile.
- [ ] Verified in browser DevTools Application tab (Manifest, Service Worker, Offline mode, zero console errors).
