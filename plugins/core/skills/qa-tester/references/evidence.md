# Ledger and Evidence

## Contents

- [Ledger](#ledger): the JSON file, its fields
- [Captures a user understands](#captures-a-user-understands): rules, two copies running, capture script
- [Terminal captures](#terminal-captures)
- [Pull request](#pull-request)

## Ledger

One JSON file outside the repository. `scripts/qa-report.mjs` checks it, draws the pairs, and writes the PR tables. Paths are relative to the file.

```json
{
  "app": "Agenda",
  "lang": "pt-BR",
  "features": [
    { "id": "F1", "name": "Remarcar um horário", "source": "README.md:6", "charter": "Explorar a remarcação com fusos diferentes para descobrir horários trocados", "status": "pass",
      "tried": {
        "normal": "Remarquei Ana de 14:00 para 15:00; aparece às 15:00",
        "invalid": "31/02 mostra 'Data inválida' e nada muda",
        "twice": "Cliquei duas vezes em Salvar; um horário só",
        "reload": "Reiniciei o app; continua às 15:00",
        "combined": "Com o filtro 'Hoje' ligado, remarcou a pessoa certa",
        "fails": "Com o servidor parado, avisa 'Sem conexão' e mantém o que digitei"
      } },
    { "id": "F2", "name": "Lembrete por SMS", "source": "README.md:9", "charter": "...", "status": "blocked", "note": "o contrato do serviço de SMS não está documentado" }
  ],
  "services": {},
  "findings": [
    {
      "id": "B1", "type": "bug", "feature": "F1", "severity": "high", "status": "fixed",
      "title": "Remarcar perto da meia-noite caía no dia errado",
      "steps": ["Abra o horário de Ana, 23:30", "Remarque para 00:15", "Volte para a semana"],
      "expected": "O horário aparece na terça, 00:15", "actual": "O horário aparece na segunda, 00:15",
      "oracle": "Claims: README.md:6",
      "cause": "a data era montada em UTC", "commit": "4f2a9c1",
      "test": "test/reschedule.test.js: keeps the day", "red": "expected 'terça' but got 'segunda'",
      "before": "shots/B1-before.png", "after": "shots/B1-after.png",
      "mark": { "before": [48, 420, 1424, 120], "after": [48, 540, 1424, 120] }
    },
    { "id": "S1", "type": "suggestion", "feature": "F1", "title": "Desfazer logo depois de remarcar", "gain": "Quem errou o dia volta com um toque, sem procurar o horário antigo" }
  ],
  "final": { "checks": ["npm test: 24 pass", "npm run lint: ok"], "sweep": "Usei as 2 funcionalidades de novo no commit final; nada mudou" }
}
```

| Field | Values |
|---|---|
| feature `status` | final verdict on the final code: `pass`, `fail`, `blocked` (needs `note`) |
| `services` | `{}`, or each outside service the app calls and what the user saw in every mode of the fake: `{ "pagamento": { "slow": "Mostrou 'Processando' e concluiu", "hang": "Em 8 s avisou e guardou o texto", "reset": "...", "lost": "...", "500": "...", "429": "...", "html": "...", "empty": "..." } }` |
| feature `tried` | the six passes, each with what you did and what the screen showed, or `n/a: why` when it cannot apply. "Not tested this session" is a gap, not an answer. Required unless `blocked`; fill it right after the run, never at the end from memory |
| finding `type` | `bug`, `suggestion`, `question` |
| finding `status` | every type needs one: `fixed` (needs `before`, `after`, `cause`, `commit`, and `test` or `testReason`; critical and high need `test`, except a `testReason` that starts with `screen:`, for what lives only in the page) or `open` (needs `reason`; a bug also needs `before`, because the owner decides by looking) |
| `specs`, `rules` | the specification files checked and one verdict per rule, from `spec-rules.mjs`: `{ "rule": "openspec/.../spec.md:12", "text": "...", "status": "meets", "seen": "Na 6ª tentativa mostrou 'Aguarde 10 min'", "finding": "B3" }`. Required when the project has `openspec/` |
| suggestion `gain` | what the user can do, or stops suffering, with it. No `status` or `reason` needed while it is only listed |
| `red` | the line the new test printed on the parent commit, from the bug itself: "is not a function" only says the code was new. Needed with `test` |
| `issue` | optional, `#12`: the pull request closes it |
| `final` | the project checks and the last sweep, after the last commit |
| `test` | a test file inside the repository, then the case: `test/reschedule.test.js: keeps the day`. A capture script outside it does not count |
| `commit` | one per cause, still in the branch; findings may share it only when their `cause` is the same text |
| `actual`, `expected` | also the captions under *before* and *after*: write what the user sees, in one short sentence |
| `start` | optional capture of the screen just before the last step, when the result makes sense only next to it (what was there before the delete) |
| `mark` | box around what changed, for when the eye has to search: `[x, y, width, height]` in image pixels: Playwright's `boundingBox()` times `deviceScaleFactor` |

## Captures a user understands

- Same route, data, viewport, theme, and scroll on both sides. Only the fix differs.
- Reproduce the moment the user notices the problem: after the reload, after the second click, with the wrong value on screen.
- Prefer the whole window, 1280 px wide, or the whole phone screen at 390 x 844 for a phone bug. A crop loses the place where it happened. The script cuts the empty bottom. Never use `fullPage`: a page that overflows gets a wider image, and the sides no longer match.
- Title and caption in the user's words: "O horário caía no dia errado", not "reschedule() drops the offset".
- Fill the app with believable sample data. `asdf` and `test1` make the image hard to read; real people's data must not appear.
- A CLI is shown as an image too. Save the real session in a `.txt` that starts with the command typed; the script draws it as a terminal window with its colors. See [Terminal captures](#terminal-captures).
- An exported file is shown open in the program that reads it (spreadsheet, PDF viewer); without one, as `.txt`.
- A defect with nothing to see (field name for screen readers, app that does not answer) goes in a `.txt` with what the user's tool really returned. Never write that text by hand. With `curl`, use `-sS`, or its progress bar enters the picture.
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

Run both copies at once and point the same script at each port; two scripts drift apart. Restart the fixed copy after every fix:

```bash
serve() { ( set -m; cd "$2" && PORT="$3" npm start > "$QA/$1.log" 2>&1 & echo $! > "$QA/$1.pid" ); }      # add the project's own data variable
stop() { kill -- "-$(cat "$QA/$1.pid")"; sleep 1; curl -s -o /dev/null "localhost:$2" && echo "port $2 STILL ANSWERS: the old process is alive"; }
serve original "$QA/original" 4101; serve fixed "$PWD" 4102
```

 The untouched copy from the preflight serves any *before* that needs retaking.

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

`--markdown` prints the totals, the feature table with what each pass showed, the fixed findings and open bugs with an image slot each, the suggestions, and the final check. Fit it into the repository's PR template, do not write the open items a second time, publish the images the way `finishing-dev` requires, and replace each `IMAGE_URL/` prefix with the published address. Order the body for a reader who does not code: what was tested, what was broken and now works (images), what is still open, then how to run the tests.
