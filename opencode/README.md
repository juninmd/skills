# OpenCode plugin

Registers this repository's skill catalog and the read-only review agent in [OpenCode](https://opencode.ai) from a single checkout. Nothing is copied and nothing is generated: the plugin reads `.agents/skills/*/SKILL.md` and `.agents/clients/opencode/agents/*.md` on load, so edits in the repository are live after `/reload`.

```
opencode/
├── index.ts        # Plugin entry: registers skills and the review agent
└── catalog.mjs     # Frontmatter reader shared with the tests
```

## Install

Global config (`~/.config/opencode/opencode.json`), pointing at a checkout:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/absolute/path/to/skills"]
}
```

Or install the repository as a package, which writes the same entry:

```bash
opencode plugin add github:juninmd/skills
```

### Context options

`options.plugins` takes context ids from `opencode/contexts.json`: `juninmd-core`, `juninmd-web`, `juninmd-mobile`, `juninmd-creative`, `juninmd-backend`, `juninmd-devops`, `juninmd-ai` (an `@skills` suffix is allowed). Combine contexts freely. An absent or empty list means the global plugin, and `juninmd` cannot be combined with a context.

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "github:juninmd/skills",
      "options": { "plugins": ["juninmd-web", "juninmd-backend"] }
    }
  ]
}
```

Pick one install method per client. The symlink install (`node .agents/tools/install.mjs opencode`) links skills, the review agent, and `~/.config/opencode/AGENTS.md`; the plugin registers the same skills and agent but cannot add the operating instructions, so keep the symlink install when you want those.

## Verify

```bash
opencode debug agents       # code-review is registered as a subagent
```

Skills appear in a session the same way installed ones do: routed by their frontmatter description, or named explicitly. During load the server logs `loading plugin` with the path you configured; a skill whose frontmatter the reader rejects stops the load with the file name instead of registering a subset.

## Scope

- The plugin needs OpenCode v2, which exposes the `skill` and `agent` transforms.
- A skill whose frontmatter uses YAML that the reader does not support stops the plugin loudly instead of loading partial data; `node --test opencode/catalog.test.mjs` checks the reader against the `yaml` parser for every skill in the catalog.
