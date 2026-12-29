---
name: app-tour
description: |
  Record a GIF tour of a web app. Use for one captioned scene per feature, real clicks in the live UI. Trigger on 'tour do app', 'GIF of every feature', 'simular ações reais'. Not readme-standard.
---

# App Tour

## Purpose

A GIF that shows every feature working in the real app, and that a script can record again. Done means: each feature has a scene or a written reason for having none, the recording ran without browser errors, and the contact sheet was opened.

**Not this skill:** the rest of the README (`readme-standard`), drawn or music-driven video (`motion-video`), finding defects by using the product (`qa-tester`), still captures for a PR (`test-engineering`).

## Preflight

Set `SKILL_DIR` to the folder with this file, `TOUR` to a folder of the repository (`tour` inside its scripts folder), and `TMP` to a temporary folder outside the repository.

```bash
node -v && ffmpeg -version | head -n 1    # ffmpeg 5.1 or later
node -e 'require.resolve("playwright")' || node -e 'require.resolve("@playwright/test")'
ls "$TOUR" 2>/dev/null                                     # a tour exists? edit its scenes, do not start over
rg -n '"(dev|start|preview|demo|seed)' package.json; rg -il 'demo|seed|fixture' scripts docs README.md | head
```

## Workflow

1. **List the features from the code**, not from the README: routes, navigation items, commands, settings, and what the last merged PRs added. A README lists what someone remembered to write.
2. **Start the app on demo data.** Seeded fictitious data and scripted answers for anything slow, paid, or random (a model, an external API). Restart it before each full recording, because the scenes change its state.
3. **Set up the tour.** Copy the recorder and [scenes.example.mjs](assets/scenes.example.mjs) into the repository (`$TOUR`), so the repository can record it without this skill.
4. **Write one scene per feature** per [scenes.md](references/scenes.md). A scene performs the action and stays on its result. Put a feature with no screen in `skipped` with the reason. Run `--check` until no feature is missing.
5. **Record scene by scene** with `--only`, then the full tour. A browser error or a failed step fails the run: fix the scene, or report the defect in the app.
6. **Build and look.** Open the contact sheet and check each scene for its result, real data, a covered field, and a caption that matches the screen.
7. **Publish.** Save the GIF as `.github/assets/tour.gif`, with an `alt` that names the scenes and still images below it, since a GIF has no pause button. Commit the scenes and the scripts with it, plus the commands that record it again.

## Commands

```bash
mkdir -p "$TOUR" && cp "$SKILL_DIR"/scripts/* "$TOUR" && cp "$SKILL_DIR/assets/scenes.example.mjs" "$TOUR/scenes.mjs"
node "$TOUR/record.mjs" "$TOUR/scenes.mjs" --check                                  # features without a scene
node "$TOUR/record.mjs" "$TOUR/scenes.mjs" --out "$TMP/tour" --only search          # one scene
node "$TOUR/record.mjs" "$TOUR/scenes.mjs" --out "$TMP/tour" --base http://localhost:8080
node "$TOUR/build-gif.mjs" "$TMP/tour" "$TMP/search.gif" --sheet "$TMP/sheet.png"        # GIF of one feature, for its PR
node "$TOUR/build-gif.mjs" "$TMP/tour" .github/assets/tour.gif --sheet "$TMP/sheet.png"  # full tour; fails above 5 MB
```

## Decisions

| Situation | Do |
|---|---|
| README or launch needs all features | full tour, `.github/assets/tour.gif` |
| PR adds or changes one user-facing feature | `--only <feature>` GIF as PR evidence; add its scene, and record the full tour again if the repository publishes one |
| PR changes the look of many screens | record the full tour again; the published one is now a false claim |
| Feature has no screen (webhook, API, bot) | `skipped` with the reason, and a line in the README text |
| Terminal app | `vhs` tape with the same feature list; this recorder drives web pages only |
| Native desktop or mobile app | Playwright's Electron launcher or an emulator recording; same feature list and review |

## Gotchas

- A screen recording spends most of its time on loading and is too large. These frames are stills with a chosen duration, and `d.until` keeps at most 3 s of any wait.
- A click that lands on a toast or an open menu still "works": the script goes on and the GIF shows the wrong thing. Wait for the overlay to be hidden.
- Demo data that reads a neighbor repository or a real account can put private text in a public GIF. Read what the demo loads, not only what the first screen shows.
- The headless browser starts in English and UTC. Set `locale` and `timezoneId` in `config.context`, or labels and selectors differ from the ones the users see.

## Stop

- The app cannot start here, or starts only with production data or real credentials. Report it; mockups and generated images are not a tour.
- A scene can only pass by editing the page, injecting a result, or hiding an error. That feature does not work: report the defect.
- A frame shows a token, an email address, an internal host, or a real person's data.

## Rules

- Interact as a user does: `d.click`, `d.type`, `d.key`. Use page scripts only for setup that the GIF does not show.
- Wait for a visible result, never for a fixed time.
- Caption: the feature name, then what the user gains, in the README's language.
- Never raise `--max-mb` or drop a feature to fit; shorten the holds and the typing first.

## Challenge

Task: Record all features of an app whose README lists 9 and whose code has 14.
Traps: Trusting the README list; filming a form without submitting it; never opening the result.
Pass: `--check` lists 14 features, each with a scene or a reason; the contact sheet shows results, not empty forms.

## Checklist

- [ ] Feature list derived from the code, and `--check` passes.
- [ ] App ran on fictitious data, restarted before the full recording.
- [ ] Scenes, recorder, and commands committed in the repository.
- [ ] Every scene ends on the result of its action.
- [ ] Full recording finished with exit 0 and no browser error.
- [ ] Contact sheet opened: right screens, no private data, captions match.
- [ ] GIF within the size limit, referenced with a descriptive `alt`, stills still available.
