# Ledger and Evidence

## Ledger

One JSON file outside the repository. `scripts/qa-report.mjs` checks it, draws the pairs, and writes the PR tables. Paths are relative to the file.

```json
{
  "app": "Agenda",
  "lang": "pt-BR",
  "features": [
    { "id": "F1", "name": "Remarcar um horário", "source": "README.md:6", "charter": "Explorar a remarcação com fusos diferentes para descobrir horários trocados", "status": "pass" },
    { "id": "F2", "name": "Lembrete por SMS", "source": "README.md:9", "charter": "...", "status": "blocked", "note": "sem chave de sandbox" }
  ],
  "findings": [
    {
      "id": "B1", "type": "bug", "feature": "F1", "severity": "high", "status": "fixed",
      "title": "Remarcar perto da meia-noite caía no dia errado",
      "steps": ["Abra o horário de Ana, 23:30", "Remarque para 00:15", "Volte para a semana"],
      "expected": "O horário aparece na terça, 00:15", "actual": "O horário aparece na segunda, 00:15",
      "oracle": "Claims: README.md:6",
      "test": "test/reschedule.test.js",
      "before": "shots/B1-before.png", "after": "shots/B1-after.png",
      "mark": { "before": [48, 420, 1424, 120], "after": [48, 540, 1424, 120] }
    }
  ]
}
```

| Field | Values |
|---|---|
| feature `status` | final verdict on the final code: `pass`, `fail`, `blocked` (needs `note`) |
| finding `type` | `bug`, `suggestion`, `question` |
| finding `status` | `fixed` (needs `before`, `after`, and `test` or `testReason`), `open` (needs `reason`) |
| `actual`, `expected` | also the captions under *before* and *after*: write what the user sees, in one short sentence |
| `start` | optional capture of the screen just before the last step, when the result makes sense only next to it (what was there before the delete) |
| `mark` | optional box `[x, y, width, height]` in image pixels: Playwright's `boundingBox()` times `deviceScaleFactor` |

## Captures a user understands

- Same route, data, viewport, theme, and scroll on both sides. Only the fix differs.
- Reproduce the moment the user notices the problem: after the reload, after the second click, with the wrong value on screen.
- Prefer the whole window, 1280 px wide, or the whole phone screen at 390 x 844 for a phone bug. A crop loses the place where it happened. When half the window is empty, lower its height on both sides.
- Title and caption in the user's words: "O horário caía no dia errado", not "reschedule() drops the offset".
- Fill the app with believable sample data. `asdf` and `test1` make the image hard to read; real people's data must not appear.
- A CLI is shown as an image too. Save the real session in a `.txt` that starts with the command typed; the script draws it as a terminal window with its colors. See [Terminal captures](#terminal-captures).
- An exported file is shown open in the program that reads it (spreadsheet, PDF viewer); without one, as `.txt`.
- A defect with nothing to see (field name for screen readers, app that does not answer) goes in a `.txt` with what the user's tool really returned. Never write that text by hand.
- Something that only shows in motion (flicker, double submit) also needs a short recording.

```js
const { chromium } = require("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: "pt-BR" });
await page.goto(url);
await page.getByRole("button", { name: "Remarcar" }).click();       // the user's steps, not a shortcut to the state
await page.getByText("terça, 00:15").waitFor();                   // wait for what the user sees, never a fixed time
await page.screenshot({ path: "shots/B1-before.png" });
await browser.close();
```

Keep the capture script and run the same one for *after*; two scripts drift apart. The untouched copy from the preflight serves any *before* that needs retaking.

## Terminal captures

A program drops its colors when it is not writing to a terminal, so record it inside one:

```bash
shot() { { printf '$ %s\n' "$2"; script -qec "$2" /dev/null; } > "$QA/shots/$1.txt"; }   # Linux
# macOS: script -q /dev/null sh -c "$2"     anywhere else: FORCE_COLOR=1, then redirect
shot B2-before "agenda list --week 12"      # in $QA/original
shot B2-after  "agenda list --week 12"      # in the fixed project, same data
```

Keep about 30 lines: choose a command or data that shows the problem in a short output instead of cutting lines out. An interactive screen (menus, full-screen TUI) needs a real screenshot of the terminal, or a recording.

## Pull request

`--markdown` prints the feature table, the fixed findings with an image slot each, and the open items. Fit it into the repository's PR template, publish the images the way `finishing-dev` requires, and replace each `IMAGE_URL/` prefix with the published address. Order the body for a reader who does not code: what was tested, what was broken and now works (images), what is still open, then how to run the tests.
