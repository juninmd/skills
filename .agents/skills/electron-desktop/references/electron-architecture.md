# Electron Architecture

The renderer runs web content. Treat it as hostile: one dependency's compromised transitive package is now running in your app. Retrofitting a layer boundary means rewriting both sides, so decide the owner of each capability before writing code; the ownership table is in `SKILL.md`.

## The Security Baseline

`webPreferences` flags and the safe preload bridge are in [security.md](security.md). The failure that belongs here: exposing `ipcRenderer` or `require` through the bridge undoes context isolation completely — the flag stays `true` and the protection is gone.

## Validate on Arrival

```js
ipcMain.handle('note:save', async (event, text) => {
  if (typeof text !== 'string' || text.length > 10_000) throw new Error('invalid');
  const target = path.resolve(NOTES_DIR, sanitize(id));
  if (!target.startsWith(NOTES_DIR)) throw new Error('path escape');   // ../../ 
  return writeNote(target, text);
});
```

| Attack | Guard |
|---|---|
| Path traversal via a renderer string | resolve, then verify the prefix |
| Command injection into `shell.openExternal` | protocol allowlist — `https:` only |
| Arbitrary channel invocation | handlers registered explicitly; unknown channel rejected |
| Malicious navigation or popup | deny `will-navigate` and `setWindowOpenHandler` by default |

## Measure Before Optimizing

Measure startup, window creation, and main-thread blocking before optimizing; a blocked main thread freezes every window at once. Long native or filesystem work runs off the main thread with a timeout and a bounded output buffer.

## Hardening Notes

- Ship auto-update over a signed channel and verify the signature before applying. An unsigned update channel is remote code execution with a progress bar.
- Dependency CVEs go to `security-ops`; broader system design to `software-architecture`; the renderer's UI work to `frontend-engineering`.
