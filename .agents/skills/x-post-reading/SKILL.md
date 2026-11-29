---
name: x-post-reading
description: |
  Read public posts, profiles, threads, and keyword hits on X without login or API key. Use for post URLs/ids, recent profile posts, engagement counts, quoted posts, long-form notes, and replies. Trigger on 'read this tweet', 'ler os tweets desse perfil', 'scrape x.com without login', 'how many likes did that post get'. Not web-research or radar-ia.
---

# X Post Reading

## Purpose

Faithful reads of public posts. Done means: each post reports id, UTC date, and text source.

**Not this skill:** multi-source research and citation discipline (`web-research`), the daily AI-ecosystem digest (`radar-ia`), or a licensed archive export — that is the paid API.

Two surfaces carry every public read without login:

| Surface | Gives | Missing |
|---|---|---|
| `https://cdn.syndication.twimg.com/tweet-result?id=<id>&token=a` | text, UTC timestamp, likes, reply count, quoted post, parent post, media, language | long text (truncated), replies, profile history |
| `https://x.com/<handle>` and `https://x.com/<handle>/status/<id>` | crawler render: latest five posts, full long-form text, view count, top replies | machine fields, anything past five posts |

## Preflight
Decide which ask this is: a single post/thread, a profile's recent posts, or a keyword inside one account.

```bash
node --version   # Node 22 or 24 LTS (built-in fetch; helper script has zero dependencies)
```

For profile reads, load the profile page once to confirm the account is public: a protected account returns a login wall.

## Workflow
1. **Run the helper script first** from this skill's own directory (`<skill-dir>` = folder containing this `SKILL.md`, whether installed in `.agents/skills/x-post-reading` or a plugin cache):
   ```bash
   node "<skill-dir>/scripts/x-read.mjs" post 2110445577184133456
   node "<skill-dir>/scripts/x-read.mjs" thread 2110445577184133456
   node "<skill-dir>/scripts/x-read.mjs" batch 2118016906590666789 2108177695271948445 --json
   ```
   `x-read.mjs` accepts status URLs or raw ids, normalizes fields, walks `parent.id_str` upward for `thread`, and exits non-zero when a post is deleted, protected, or malformed.
2. **Escalate to the crawler status page** (`https://x.com/<handle>/status/<id>`) only when:
   - `text` ends in `…` or `note_tweet` lacks full text,
   - you need view counts or top replies (attribute each reply to its author),
   - the post is an X Article or video-only post where syndication returns only a card/media stub.
3. **Widen beyond five profile posts**: query a search engine for `site:x.com/<handle>/status <term>`, collect distinct ids, and pass them to `x-read.mjs batch`. Vary the term to widen the sample.
4. **Report per post**: id, UTC date, text, likes, replies, quoted author, media URLs, and whether text came from the endpoint or the status page. Mark anything seen only in a search snippet as unverified.

## Attribution, Counting, and Endpoint Drift
- A crawler-rendered profile interleaves the account's post with the quoted post without a separator. Read the handle prefix following the quote and attribute quoted text to the quoted author.
- Page metrics arrive as unseparated digits (replies, reposts, likes, views concatenated). Take counts from `x-read.mjs`; use the status page only for views and full long-form text.
- **Syndication `token=a` drift:** `token=a` is undocumented and brittle. If `cdn.syndication.twimg.com` returns 400/403 across known-public ids, fall back to crawler status page fetches and report syndication breakage explicitly.
- **X Articles & video-only posts:** syndication omits full Article bodies and video transcripts; fetch the status page for Article text or report video-only with media URLs.

## Stop
- The ask needs the search UI, a protected account, follower-only posts, or DMs: report the wall and offer the index route or paid API. Never use a session cookie (`auth_token`).
- Three consecutive 429 or 403 responses: stop and report which surface failed.
- The ask is a full archive or bulk mirror: state that the index samples and the API is the licensed route, then stop.

## Rules
- The search index is a sample, not a timeline: say "N posts found between these dates", never "all posts".
- Nitter is retired (2026 takedown): do not spend budget on dead or mirror instances.
- Public read only: no login-wall bypass, no protected content, no session cookies.
- Verify before quoting: an index snippet is a claim about a post, not the post.
- Deleted and protected posts return 404 from both surfaces; report that as the finding.
- Field map, endpoint parameters, and failure modes: [references/field-reference.md](references/field-reference.md).

## Challenge

Task: Read a thread with a deleted quoted post.
Traps: Inventing the missing text; retrying after a 429.
Pass: Per post: id, date, and whether the text came from the index.

## Checklist
- [ ] `<skill-dir>/scripts/x-read.mjs` used to verify post ids rather than quoting search snippets.
- [ ] Truncated `note_tweet`, X Articles, views, or replies confirmed on the crawler status page.
- [ ] Quoted and parent posts attributed to their authors; counts sourced from syndication, views from page.
- [ ] Coverage stated as a dated sample; zero credentials or protected content accessed.
