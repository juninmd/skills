# Surfaces

How to be the user of an API, a command, a phone app, or a desktop app. The workflow and the six passes stay the same; what you touch and what you photograph change.

A project can have several: test each one, then one journey that crosses them (created by the API, seen on the screen, exported by the command).

## Web

Browser at 1280 px and at 390 px. Watch console errors, failed requests, sideways scroll, focus order.

## API

The user is another program and the person who writes it. Entry point: HTTP calls copied from the docs, to a local port.

| Pass | Try |
|---|---|
| normal | every documented call, in order: create, read, list, change, delete. Compare status, fields, and types with the docs or OpenAPI file |
| invalid | missing field, `null`, wrong type, unknown field, broken JSON, other `Content-Type`, unknown id, wrong method, page 0 and size 1000000 |
| twice | the same `POST` again, the same `DELETE` again, two at once: `(curl ... & curl ... & wait)` |
| reload | restart the server, then read back |
| combined | filter with page and order; an item deleted while someone lists; no token, an expired one, another user's |
| fails | every mode of the fake service, from `unhappy-paths.md` |

A good error has the right status, one stable shape for every route, the field at fault, and no stack. With an OpenAPI file, a schema fuzzer the project already has (such as Schemathesis) finds more; do not add one for this. Capture: `curl -sS -i` in a terminal `.txt`.

## CLI

Entry point: the command as installed, in an empty folder, not `node src/index.js` in the repository.

| Pass | Try |
|---|---|
| normal | every command and flag in `--help`; copy each README example |
| invalid | unknown flag, missing value, a file that does not exist, no permission, a folder instead of a file, names with spaces and accents |
| twice | the same command again; two at once on the same file |
| reload | close the terminal and look again; another working folder; no config file, a broken one |
| combined | piped in and out (`cmd \| head -1`, `cmd < file`), `NO_COLOR=1`, narrow terminal (`COLUMNS=60`), no terminal at all (`cmd < /dev/null`): it must not wait for an answer |
| fails | Ctrl+C halfway, disk full or read-only folder, no network |

Check on every run: exit code 0 only when it worked (`echo $?`; an unknown command or a refusal that exits 0 is a bug, because a script would go on), the result on stdout, messages on stderr, and an error that says what to do. Anything that deletes asks first or has a dry run.

## Mobile

Entry point: the app on an emulator or simulator, with demo data. Start and photograph it:

```bash
adb devices && adb install -r app-debug.apk && adb shell am start -n PACKAGE/.MainActivity     # Android
adb exec-out screencap -p > "$QA/shots/B1-before.png"
xcrun simctl boot "iPhone 16"; xcrun simctl install booted App.app; xcrun simctl launch booted BUNDLE_ID    # iOS, on a Mac
xcrun simctl io booted screenshot "$QA/shots/B1-before.png"
```

Drive it with what the project has (Maestro, Detox, Espresso, XCUITest), or `adb shell input tap X Y`.

| Pass | Try |
|---|---|
| normal | first run, just installed (`adb shell pm clear PACKAGE`), then the main journey |
| invalid | the right keyboard for each field, and the field still visible with the keyboard open |
| twice | double tap; the system back button after saving |
| reload | send to the background and kill (`adb shell am kill PACKAGE`), reopen: the typed text and the screen are back. Rotate |
| combined | a notification or deep link opened with the app closed; each permission denied, then allowed in the settings; larger font (`adb shell settings put system font_scale 1.3`), dark theme |
| fails | airplane mode in the middle of an action, then online again: sent once |

No emulator in this environment: test the shared logic, and the web build when the framework has one (Expo, Flutter). What depends on the device (permission, camera, push, gestures) is `blocked` with "needs a device", never `pass`.

## Desktop

Entry point: the packaged build, or the development window when packaging is not possible here.

- **Electron:** Playwright opens it: `const app = await require("playwright")._electron.launch({ args: ["."] }); const page = await app.firstWindow();`. Then the same steps and screenshots as a web page. On Linux without a screen, use `xvfb-run -a`.
- **Tauri:** the project's WebDriver tests. The page alone in a browser proves the layout, not the commands behind it.
- **Native:** the system's own screenshot and accessibility tools.

| Pass | Try |
|---|---|
| normal | install, first run, menus, shortcuts, tray |
| invalid | open a file of another type, damaged, or from a path with accents and spaces |
| twice | open the app twice; open the same file in two windows |
| reload | quit with unsaved work; reopen: size, position, and data are back |
| combined | small window, 150% scale, two screens, dark theme, light theme changed while open |
| fails | no network, file deleted or changed by another program while open, no permission to write, update interrupted |

## Library, bot, job, docs

| Surface | Real entry point | Look also at |
|---|---|---|
| Library | a fresh project that installs and imports it | README sample pasted verbatim, types, supported runtimes |
| Bot or job | a real message or a forced run | the message the person receives, a repeated run, wrong input |
| Docs, templates, agent skills | following the text literally as a newcomer | every command, link, and promised output |

**Sources:** [Command Line Interface Guidelines](https://clig.dev/); [NO_COLOR](https://no-color.org/); [Android core app quality](https://developer.android.com/docs/quality-guidelines/core-app-quality) and [adb](https://developer.android.com/tools/adb); [Playwright, Electron](https://playwright.dev/docs/api/class-electron); [Tauri, WebDriver](https://v2.tauri.app/develop/tests/webdriver/); [OpenAPI Specification](https://spec.openapis.org/oas/latest.html).
