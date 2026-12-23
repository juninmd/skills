# Serving Agent Skills over MCP

## Contents

- When to Use It
- Declare the Extension
- Methods
- Manifest Rules
- Limits
- Errors
- Host Behavior to Expect
- Test Checklist

The Skills extension (`io.modelcontextprotocol/skills`, SEP-2640, Final) lets a server publish Agent Skills: a directory with `SKILL.md` plus supporting files. Discovery uses `skills/list` and `skills/get`; file bytes still flow through `resources/read`. Source: [Skills extension overview](https://modelcontextprotocol.io/extensions/skills/overview.md) and the [full specification](https://github.com/modelcontextprotocol/ext-skills/blob/main/specification/beta/skills.mdx). Claude Code made skills from MCP servers generally available in 2.1.353 ([CHANGELOG](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md)).

## When to Use It

This table and the advice marked "Practice" below are this skill's guidance, not spec text.

| Need | Mechanism |
|---|---|
| A workflow that chains several of this server's tools, with references | serve it as a skill |
| One action | a tool, not a skill |
| Read-only context the model fetches on demand | a plain resource |
| A template the user triggers by name | a prompt |

Ship a skill from the server when its instructions describe that server's tools, so instructions and tools version together.

## Declare the Extension

Declare both `resources` and the extension in `server/discover`. A server that declares it MUST implement `skills/list` and `skills/get`.

```json
{
  "capabilities": {
    "resources": {},
    "extensions": {
      "io.modelcontextprotocol/skills": { "directoryRead": true }
    }
  }
}
```

`directoryRead` (default `false`) advertises `resources/directory/read`; an empty object means skills without directory reads. Set it to `true` only if every directory in the served skill namespaces answers. Examples in the spec use protocol revision `2026-07-28` or later, where every request carries `_meta`.

## Methods

| Method | Returns | Notes |
|---|---|---|
| `skills/list` | `skills[]` entries: `uri` (of `SKILL.md`), `frontmatter` (all fields, unchanged), `resources` (manifest or `"dynamic"`) | paginate with `nextCursor`; never split one entry's manifest across pages |
| `skills/get` `{ uri }` | `result.skill`, same shape as a list entry | MUST answer for every skill served, listed or not |
| `resources/read` | file bytes for `SKILL.md` and supporting files | same server that listed the skill |
| `resources/directory/read` | direct children; child dirs use `mimeType: "inode/directory"` | only when `directoryRead: true`; no trailing slash on directory URIs |

Every list and get result MUST include `resultType: "complete"`, `ttlMs`, and `cacheScope`. Cache fields describe freshness, not integrity.

## Manifest Rules

- Each `resources` entry carries the file `uri`, `digest` as `sha256:<hex>` over the raw bytes served, and `size` in bytes. Include `SKILL.md` and every supporting file.
- Practice: compute digests from the exact bytes `resources/read` returns. A trailing newline or a CRLF conversion changes both digest and size, and the host rejects the file.
- `SKILL.md` starts with YAML frontmatter holding `name` and `description`; the last segment of its parent directory MUST equal `name` (`skill://code-review/SKILL.md` for `name: code-review`).
- Relative links resolve against the skill root: `references/checklist.md` becomes `skill://code-review/references/checklist.md`.
- Use `skill://` URIs (SHOULD). Names are labels, not unique keys: hosts key skills by server identity plus URI.
- Generated content without stable bytes uses `"resources": "dynamic"`. Hosts MAY refuse it, and approval never covers its future content, so prefer a manifest (practice).

## Limits

Servers SHOULD NOT exceed **512 files or 16 MiB per skill**, `SKILL.md` included. Hosts MUST accept skills up to these limits and MAY accept larger ones, so treat the limit as the portable ceiling. Practice: fail the build above it.

## Errors

| Condition | Response |
|---|---|
| Unknown skill or file, invalid directory URI | JSON-RPC `-32602` (Invalid params) |
| Internal failure | JSON-RPC `-32603` (Internal error) |
| Digest, size, frontmatter, or manifest mismatch | host-side: rejects content and refreshes with `skills/get` |

## Host Behavior to Expect

- Reading `SKILL.md` does not activate a skill; the host loads it through its own path, after any user approval.
- Hosts read files only on need, only for URIs in the retained manifest, and verify size, SHA-256, and frontmatter field by field before use.
- Persisted approval binds to the full set of URIs and digests. Changing, adding, or removing any file forces a new approval. Practice: batch skill edits into releases.
- Skill content is untrusted input to the host: `allowed-tools` and code execution need per-skill user approval, and a nested skill needs fresh consent.

### Claude Code limits

Checked against the [MCP docs](https://code.claude.com/docs/en/mcp.md#use-skills-from-mcp-servers) and [CHANGELOG](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) (2.1.347), December 2026:

- `claude -p`, GitHub Actions, and the Agent SDK do not load MCP skills, on any provider. Test a served skill in an interactive session, not a headless run.
- On Amazon Bedrock, Google Cloud's Agent Platform (Vertex), Microsoft Foundry, and the other supported clouds, MCP skills load only when an admin sets `disableDirectMcpSkills: false` in managed settings, on Claude Code 2.1.347 or later. They stay off behind an LLM gateway or proxy base URL.

## Test Checklist

- [ ] `server/discover` shows `resources` and `io.modelcontextprotocol/skills`.
- [ ] For each served skill, the SHA-256 and byte length of the `resources/read` bytes match the manifest's `digest` and `size`.
- [ ] `skills/get` works for an unlisted skill URI; an unknown URI returns `-32602`.
- [ ] Frontmatter in the list entry equals the parsed `SKILL.md` frontmatter, field by field.
- [ ] No skill exceeds 512 files or 16 MiB.
- [ ] `resources/directory/read` is either undeclared or answers every directory without a trailing slash.
- [ ] A Claude Code smoke test runs interactively, not with `claude -p`; on a cloud provider, `disableDirectMcpSkills: false` is set in managed settings.
