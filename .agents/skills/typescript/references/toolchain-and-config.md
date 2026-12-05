# Toolchain and Config

Open when writing or repairing a `tsconfig`, separating type-check from build, or moving a repository from TypeScript 6 to the native TypeScript 7 compiler.

## Contents

- Read the Config That Runs
- Shared Base and Recipes
- Type-Check Is Not Build
- TypeScript 6 Defaults and Removed Options
- The 6-to-7 Migration
- Parallel Compilation and the 6.0 API
- Symptom to Fix
- Sources

## Read the Config That Runs

`tsc --showConfig` prints the merged result, so it shows what an `extends` chain or a CLI override actually produced. Read that, not the nearest file.

```bash
npx tsc --version
npx tsc --showConfig | jq '.compilerOptions | {strict, target, module, moduleResolution, types, rootDir}'
npx tsc --noEmit
```

Record the version before touching flags: a 6.0 default is not a 5.x default. Use the installed compiler (`npx --no-install`, `pnpm exec tsc`, or `node_modules/.bin/tsc`); a fresh download makes two runs incomparable.

## Shared Base and Recipes

Every package starts from this base; each recipe adds to it.

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "resolveJsonModule": true
  }
}
```

`isolatedModules` and `verbatimModuleSyntax` let every file be transpiled alone: a type-only import must say `import type`, so a single-file transpiler knows exactly what to erase. `skipLibCheck` drops third-party declaration noise; it never skips checking the package's own code.

| Target | Options to add | Notes |
|---|---|---|
| Bundler app (Vite, Next) | `"module": "preserve"`, `"moduleResolution": "bundler"`, `"noEmit": true`, `"lib": ["ES2022", "DOM", "DOM.Iterable"]`, `"jsx": "react-jsx"` | The bundler emits; `tsc` only checks |
| Node service or CLI | `"module": "nodenext"`, `"target": "ES2022"`, `"lib": ["ES2022"]`, `"rootDir": "./src"`, `"outDir": "./dist"`, `"types": ["node"]` | Nodenext implies nodenext resolution; relative imports need `.js` |
| Library | `"declaration": true` | Monorepo adds `"composite": true`, project references, and `"declarationMap": true` |
| Code run by type stripping | `"erasableSyntaxOnly": true` | Forbids enums, runtime namespaces, parameter properties, and `import x = require()` |

`erasableSyntaxOnly` is required when code runs through Node's type stripping or a strip-only transpiler; an `enum` that compiled under `tsc` fails there. `isolatedDeclarations` needs explicit types on every export and exists for libraries that want fast parallel declaration emit, not apps. `exactOptionalPropertyTypes` is opt-in and noisy: adopt it per package after `strict` is clean.

## Type-Check Is Not Build

The bundler strips types; it does not check them. Keep a script that only checks (`"typecheck": "tsc --noEmit"`) and run the same one locally and in CI. A green `vite build` or `esbuild` run is not evidence that the types are sound; only the `typecheck` exit code is.

## TypeScript 6 Defaults and Removed Options

6.0 changed defaults under existing configs. State the intended value wherever the new default is wrong for the target.

| Option | 6.0 default | Action |
|---|---|---|
| `strict` | `true` | A legacy package still migrating sets `"strict": false` explicitly |
| `module` | `esnext` | Set `nodenext`, `preserve`, or `bundler` per the recipe |
| `target` | Floating current ES version (`es2025` in 6.0) | Pin `target` when output must match a runtime |
| `types` | `[]`, no automatic `@types/*` | Add `"types": ["node"]`; `"types": ["*"]` restores the old inclusion |
| `rootDir` | Directory containing `tsconfig.json` | Set `"./src"` when output used to land in `dist/src` |
| `noUncheckedSideEffectImports` | `true` | Add a declaration for side-effect imports of assets, such as `declare module "*.css";` in a `.d.ts` file |
| `libReplacement` | `false` | Leave off unless the repo relies on replacement libs |

Deprecated in 6.0, hard errors in 7.0. Migrate before switching the CLI.

| Wrong in 7.0 | Right |
|---|---|
| `"target": "es5"` | Raise `target`; let a bundler handle legacy browsers |
| `"downlevelIteration": true` | Delete it and raise `target` |
| `"moduleResolution": "node"`, `"node10"`, or `"classic"` | `"bundler"` for bundled apps, `"nodenext"` for Node |
| `"module": "amd"`, `"umd"`, `"systemjs"`, or `"none"` | `"esnext"`, `"preserve"`, or `"nodenext"` |
| `"baseUrl": "./src"` plus bare imports | `"paths": { "@/*": ["./src/*"] }`, no `baseUrl` |
| `"esModuleInterop": false` or `"allowSyntheticDefaultImports": false` | Delete the line; keep the default |
| `"outFile": "./dist/bundle.js"` | Emit per module and let a bundler concatenate |
| `/// <reference no-default-lib="true"/>` | Delete the directive; set `lib` explicitly |

`moduleResolution: "bundler"` is allowed together with `"module": "commonjs"`; that pairing does not force an ESM switch. `"ignoreDeprecations": "6.0"` is a stopgap that silences the 6.0 warnings. It is never the end state: delete it once the warnings are fixed, or the suppression outlives the migration.

## The 6-to-7 Migration

1. Install 6.0 (`npm install -D typescript@^6.0.2`), run `typecheck`, and fix every deprecation warning. 6.0 is the last JavaScript-based release and the bridge to 7.
2. Delete `"ignoreDeprecations": "6.0"` and rerun to prove nothing was still hiding.
3. Optionally run `npx tsc --noEmit --stableTypeOrdering` to preview the diagnostic order 7.0 uses.
4. Install 7.0 (`npm install -D typescript@^7.0.2`); the `tsc` binary name is unchanged. Rerun the same `typecheck`.
5. Keep the 6.0 API only for the tools that still need it; the CLI is 7.0.

An experimental `ts5to6` codemod exists for the `baseUrl` and `rootDir` fixes. Read its diff file by file; it does not know the repo's intent. The 7.0 compiler is a native port, typically about 8-12x faster on full builds; 7.0.2 is current and 7.1 is in RC.

## Parallel Compilation and the 6.0 API

7.0 adds `--checkers` (default 4), `--builders` for project-reference builds, and `--singleThreaded`. On a small CI runner, lower `--checkers` or use `--singleThreaded` when memory is tight, and measure the wall clock before and after with `time npx tsc --noEmit`; do not assume a tuning win.

7.0 ships no programmatic API (7.1 is expected to). Tools built on the JS API still need 6.0 for now, including typescript-eslint and some editor or language-service integrations for Vue, Svelte, Astro, MDX, and Angular templates. Check each tool's current support. `@typescript/typescript6` provides a `tsc6` executable and the 6.0 API; install both versions with package aliases so the tools keep finding `typescript`:

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

With both aliases `npx tsc` runs 7.0 and `tsc6` runs 6.0; the `typescript` alias stays on 6.0 for tools that import it. Remove the alias once a tool ships 7.0 API support.

## Symptom to Fix

| Symptom | Fix |
|---|---|
| `'baseUrl' is deprecated` | Move the prefix into the matching `paths` entry |
| `Cannot find name 'process'` after 6.0 | Add `"types": ["node"]`; `types` now defaults to `[]` |
| Output moved from `dist/` to `dist/src/` | Set `"rootDir": "./src"` |
| Node ESM relative import fails at runtime | Add the `.js` extension, as in `./order.js` |
| Type errors ship while the build stays green | Add the `typecheck` script and run it in CI |
| Editor or lint plugin breaks on 7.0 | That tool still needs the 6.0 API; check its support |
| CI runs out of memory after 7.0 | Use `--checkers 2` or `--singleThreaded` |

## Sources

- Announcing TypeScript 7.0 - https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ - native compiler, parallelism flags, API status, and the speed figure
- Announcing TypeScript 6.0 - https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/ - changed defaults, deprecated options, and migration order
- TSConfig Reference - https://www.typescriptlang.org/tsconfig/ - semantics of the options used in the recipes
- Total TypeScript tsconfig Cheat Sheet - https://www.totaltypescript.com/tsconfig-cheat-sheet - shared base and per-target recipes
- TypeScript Releases - https://github.com/microsoft/TypeScript/releases/ - version numbers and release notes
