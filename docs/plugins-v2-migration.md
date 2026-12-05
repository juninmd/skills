# Plugin migration to 2.0.0

Version 2.0.0 splits the plugin catalog into one global bundle and seven focused contexts, and adds Codex and Antigravity manifests. The skills themselves are unchanged; only their plugin grouping moved.

## What changed

- `.agents/plugins.yaml` is the source of truth. `pnpm run plugins:generate` writes every manifest, marketplace, `opencode/contexts.json`, and the README/docs tables.
- Contexts are now `core`, `web`, `mobile`, `creative`, `backend`, `devops`, and `ai`; `juninmd-web` no longer carries mobile, desktop, 3D, or dubbing skills.
- Codex reads `.agents/plugins/marketplace.json` (native repo marketplace) as well as the legacy-compatible `.claude-plugin/marketplace.json`.
- Each plugin ships `.antigravity-plugin/plugin.json` for the Antigravity CLI.
- Install one global plugin **or** contexts per client, never both. Contexts combine.

## Moved skills

| Skill | Before | After |
|---|---|---|
| `stack-selection` | `juninmd-web` | `juninmd-core` |
| `react-native-expo` | `juninmd-web` | `juninmd-mobile` |
| `flutter` | `juninmd-web` | `juninmd-mobile` |
| `android-native` | `juninmd-web` | `juninmd-mobile` |
| `ios-engineering` | `juninmd-web` | `juninmd-mobile` |
| `electron-desktop` | `juninmd-web` | `juninmd-mobile` |
| `tauri-desktop` | `juninmd-web` | `juninmd-mobile` |
| `threejs` | `juninmd-web` | `juninmd-creative` |
| `3d-models` | `juninmd-web` | `juninmd-creative` |
| `motion-video` | `juninmd-web` | `juninmd-creative` |
| `goldsrc-modding` | `juninmd-backend` | `juninmd-creative` |
| `local-dubbing` | `juninmd-ai` | `juninmd-creative` |

Everything else stayed in its previous context.

## How to migrate

If you installed the global `juninmd@skills` bundle, update the marketplace and reinstall:

```bash
claude plugin marketplace update skills
claude plugin install juninmd@skills
```

If you installed `juninmd-web@skills` and used the moved skills, add the new context after updating:

```bash
claude plugin marketplace update skills
claude plugin install juninmd-mobile@skills
claude plugin install juninmd-creative@skills
```

Codex and Antigravity use the same ids through their own commands:

```bash
codex plugin marketplace upgrade skills
codex plugin add juninmd-mobile@skills
agy plugin install https://github.com/juninmd/skills/tree/master/plugins/mobile
```

For the symlink installer, select the contexts you need; links outside the selection are removed so switching is idempotent:

```bash
node .agents/tools/install.mjs codex --plugin juninmd-mobile --plugin juninmd-creative
node .agents/tools/install.mjs --check
```

OpenCode reads the same ids from `options.plugins`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "github:juninmd/skills",
      "options": { "plugins": ["juninmd-mobile", "juninmd-creative"] }
    }
  ]
}
```
