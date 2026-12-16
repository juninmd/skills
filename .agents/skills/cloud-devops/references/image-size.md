# Shrinking Container Images

Read this when the task is "make the image smaller", a base-image swap, or a review of what the
final stage carries. Done means: the before/after size comes from a real build, or the report says
plainly that it is an estimate and why.

## 1. Measure First

Compare the final filesystem, not `docker images` (that column mixes shared layers):

```bash
cid=$(docker create "$IMAGE"); docker export "$cid" | wc -c            # unpacked bytes
docker export "$cid" | gzip -1 | wc -c; docker rm "$cid" >/dev/null   # rough pull size
```

Build the old Dockerfile (`git show HEAD:Dockerfile`) and the new one with the same context, then
start the new image and hit its health route before calling the change done. When a build cannot
run (blocked package mirror, private registry token), say the number is an estimate from the base
image difference.

## 2. Pick the Base by What the App Needs

| Situation | Base | Note |
|---|---|---|
| Bun, no native modules | `oven/bun:<v>-alpine` | about half of `oven/bun:<v>` (the default tag is Debian) |
| Bun or Node with a native module that has no musl build | `-slim` | same packages as `-debian`, without docs and locales; drop-in swap |
| Node app on `node:<v>` (full) | `node:<v>-alpine` or `-slim` | the full image carries compilers and headers |
| Python with binary wheels (`psycopg2-binary`, CPU `torch`) | `python:<v>-slim` | do not add the matching `-dev` apt package; the wheel ships the library |
| Static site | `nginx(-unprivileged):alpine` after a build stage | copy only `dist/` |

Musl blockers seen in practice: `sqlite-vec` (no musl build), `@napi-rs/canvas`, `sharp` (check
the version), `node-datachannel`, `better-sqlite3`/`sqlite3` without a prebuilt musl binary, Playwright,
SteamCMD and other 32-bit game servers. Check the lockfile, not only `package.json`, because a
shared package can pull one in.

Alpine swaps need small edits: `groupadd/useradd` become `addgroup -S`/`adduser -S -D`; busybox
`wget` already exists, so drop `apt-get install wget`; `TZ` works once the time zone package is present or the
runtime ships its own zone data (Bun does).

## 3. Keep Build Tools Out of the Final Stage

- Install production dependencies in their own stage (`npm prune --omit=dev`,
  `pnpm install --prod`, `bun install --production`) and copy only `node_modules`.
- Do not `npm install -g pnpm` in the runtime stage: the tool and its store stay in the image.
- Compilers (`python3 make g++`, `build-essential`) belong in a stage the runtime never inherits.
- Copy the runtime's own files (`src`, `dist`, `migrations`), not the whole `/app` from the build
  stage, which drags dev dependencies, tests, docs, and desktop or mobile build sources along.
- A `.dockerignore` with `.git`, `node_modules`, `dist`, `coverage`, `.env*` keeps a local
  `node_modules` from overwriting the clean install after `COPY . .`.

## 4. Do Not Install Tools Only for a Health Check

`curl` for `HEALTHCHECK` costs several MB. Use busybox `wget -qO- http://localhost:PORT/health`
on Alpine, or `node -e "fetch(...)"` on Node images. Update the same probe in `docker-compose.yml`.

## 5. Check Who Else Runs the Image

Before removing a binary (`uv`, `curl`, a shell, the package manager), search the deployment
manifests that run this image: CronJob `command:`, Job args, Compose `command:` and health checks,
Kubernetes `exec` probes. A CronJob that runs `uv run python -m ...` breaks if the final stage no
longer has `uv`.

## 6. Ship It

One PR per repository, with the measured before/after in the description. Where CI cannot build
the image (budget, missing secret), say so in the PR. On repositories with the billing auto-merge
bot, add the `do-not-merge` label until the owner agrees.
