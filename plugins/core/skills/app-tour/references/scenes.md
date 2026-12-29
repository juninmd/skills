# Writing scenes

Open this file when writing or fixing the scenes of a tour.

## The scenes file

| Export | Content |
|---|---|
| `features` | ids of every feature a user can reach, taken from the code |
| `skipped` | feature id to the reason it has no scene |
| `config` | `base`, `viewport`, `context` (Playwright context options), `ready(page)`, `timeout` (ms for each wait, 15000 by default), `ignoreErrors` (regular expressions), `caption` (`background`, `color`, `accent`, `font`) |
| `scenes` | list of `{ feature, title, text, run(d, page, { open }) }`, in the order of the GIF |

`open(options)` returns a second page with its own context: a phone, another user, another theme. Show it with `d.hold(ms, thatPage)`.

A scene must also work alone with `--only`, so it starts by going to its own screen.

## Director calls

| Call | Use it for |
|---|---|
| `d.hold(ms)` | stay on the current screen: 1200 to 2000 ms for a result, 600 to 900 ms for a step |
| `d.click(locator, { settle, hold })` | move the cursor, click, wait `settle` ms, then show the outcome for `hold` ms |
| `d.point(locator)` | show where something is without clicking, such as a file button that opens a system dialog |
| `d.type(text, step)` | type into the focused field, `step` characters per frame |
| `d.key("Enter", { hold })` | press a key and show the outcome |
| `d.until(promise)` | show a streamed answer or a progress bar until the promise settles; the GIF keeps at most `{ max: 3000 }` ms of it |

## Order and length

Start with the feature that explains the product, follow the path of a new user, and end with themes, languages, and mobile. Plan 3 to 6 seconds a scene, and 2 minutes for the whole tour.

## Fixing a run

| Symptom | Cause and fix |
|---|---|
| `not visible` | the element is in a closed menu or drawer; open it with `d.click` first |
| Text goes to the wrong field | focus moved after a render; click the field again after the wait |
| Scene passes alone and fails in the full run | state left by an earlier scene; go to the screen again and close what that scene opened |
| Full run fails the second time | the demo keeps the data of the first run; restart it |
| `Timeout 15000ms` on a slow answer | pass the limit to that wait, `waitFor({ timeout: 60_000 })`, or raise `config.timeout` |
| `console:` error | a real defect, or noise such as a missing favicon; add only confirmed noise to `ignoreErrors` |
| Cursor frames show the old screen | expected: the cursor moves over the last frame before the click |

## Too large

Apply in this order, and build again after each one:

1. Raise `step` in long `d.type` calls and shorten the text.
2. Replace `d.until` with a wait and one `d.hold` where the progress adds nothing.
3. Turn off an animated background or a photo wallpaper outside the scene that shows it.
4. Reduce the viewport to 1120 by 680.
