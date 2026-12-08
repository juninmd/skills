# Before and after captures

## Contents
- Walk
- Audit
- Composite

## Walk

Serve the built app statically and mock the API in the browser, so every screen has data without a backend. One script, run twice (before the change, after it), once per viewport.

```bash
node walk.cjs out/before/desktop 1280 800
node walk.cjs out/before/mobile 390 844
```

The script uses Playwright: `page.route('**/api/**', ...)` returns JSON fixtures, `page.screenshot({ path })` writes one file per screen with the same names in both runs. Cover login, empty, filled, a modal or picker, settings and any list screen. Use `isMobile` and `hasTouch` for 390 px.

## Audit

After each screen, evaluate in the page and print one line:

```js
({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
   small: [...document.querySelectorAll('button, a[href], input:not([type=checkbox]), select, textarea')]
     .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 40 && !e.closest('[hidden]'); }).length })
```

Overflow must be 0; compare the small-target count with the before run and never add to it.

## Composite

Stack one image per screen: title, before and after desktop side by side, then before and after mobile below. Pillow is enough (`Image.new`, `paste`, `ImageDraw.text`). Keep the files outside the repository or ignore the folder. Send each image to the user and say which states, skins and devices were not captured.
