# Strict Migration

Open when a codebase still runs with `strict: false`, when a package is joining a strict workspace, or when an error count has to go down without stopping feature work.

## Contents

- Decide the Order
- Measure Before You Turn Anything On
- Triage Errors by Class
- Flags and What Each One Exposes
- The `any` Budget
- Suppressions With an Expiry
- Make the Gate Stick
- Packages and Monorepos
- Stop Conditions

## Decide the Order

Turn flags on one at a time, smallest blast radius first, with the error count recorded before and after each step:

1. `strictNullChecks` — the largest real bug finder, and the one that forces boundary parsing.
2. `noImplicitAny` — annotate the source of the value, not each use; a cast here only moves the hole.
3. `strictFunctionTypes`, `strictBindCallApply`, `useUnknownInCatchVariables` — mostly mechanical.
4. `noUncheckedIndexedAccess` — surfaces every index that may be missing; expect real fixes, not annotations.
5. `exactOptionalPropertyTypes` — exposes `undefined` vs absent; adopt after the boundary types are settled.

`strict: true` turns the first group on together. Adopting it wholesale is fine when the error count is small; on a legacy tree, the per-flag order above produces reviewable changes.

Since TypeScript 6.0, `strict` defaults to `true`. A legacy codebase that relied on the old default must now write `"strict": false` explicitly to keep its current error set while it migrates; record the pin with an owner and a removal date, because it is a temporary exception, not the destination. A 5.x-era config without a `strict` line changes meaning the moment the compiler is upgraded.

## Measure Before You Turn Anything On

```bash
# baseline: errors with the current config, then with the flag you want
npx --no-install tsc --noEmit --pretty false | rg -c 'error TS' || true
npx --no-install tsc --noEmit --pretty false --strictNullChecks | rg -c 'error TS' || true
```

Use the installed compiler; `npx --no-install` refuses to download one, which is what keeps two runs comparable.

Record the number and the top error codes (`TS2531` object possibly null, `TS2345` argument mismatch, `TS7053` implicit any index). The distribution decides the work: two thousand `TS2531` errors along one data flow are one boundary fix, repeated.

## Triage Errors by Class

Work in this order, because each class fixes the next one for free:

1. **Missing or lying boundaries.** Parse the payload once, then delete the property checks downstream. This removes the most errors per edit.
2. **Implicit `any` from a loose source.** Type the source (function return, `Object.keys`, index access) instead of annotating each use.
3. **Nullability that a guard already handled but did not narrow.** Restructure the guard so the compiler can see it: early return, a helper that returns a value, or a guard function.
4. **Real null bugs.** These are the point of the migration: a real path where the value can be missing. Fix the flow, not the type.
5. **Third-party types that are wrong or missing.** Add a local declaration file and note it in the PR; never widen the call site to `any` to get past a stub.

Fix classes in batches, not files in order. One boundary repair that clears 300 errors is a better commit than 300 annotations.

## Flags and What Each One Exposes

| Flag | What it exposes | Typical fix |
|---|---|---|
| `strictNullChecks` | Every value that may be missing | Parse or guard at the boundary; early return |
| `noImplicitAny` | Unannotated parameters and indexes | Type the source, not the use |
| `noUncheckedIndexedAccess` | `array[i]` and `record[key]` may be absent | Check, default consciously, or use a typed lookup |
| `exactOptionalPropertyTypes` | A field set to `undefined` where the type allows only absent | Separate shapes; omit instead of assign |
| `verbatimModuleSyntax` | Type-only imports surviving to runtime | `import type` where the value is unused |
| `isolatedModules` | Constructs that need whole-program analysis | Re-export with `export type` |

## The `any` Budget

Write the count down before the migration, add a CI check that fails when it grows, and treat the number as a ratchet. Established `any`s stay until touched; a new one never lands.

```bash
rg -n ': any\b|<any>|\bas any\b' -g '*.ts' -g '*.tsx' | wc -l
```

A budget with no script behind it is a wish. If a lint rule exists in the repo, set it to error instead: an error that names the fix (`use unknown and narrow`) outperforms a paragraph in a guide.

## Suppressions With an Expiry

`@ts-expect-error` is acceptable when the error is the third-party type's fault and a comment names why. `@ts-ignore` hides the reason and keeps hiding it after the upstream fix ships, so prefer `@ts-expect-error`: it fails once the error disappears, which is the reminder you wanted.

Every suppression carries a link to an issue and a date. A suppression with no owner is a permanent hole.

## Make the Gate Stick

1. Add `typecheck` to CI and keep it as a required check.
2. Pin the TypeScript version in the lockfile; a compiler bump is its own change with its own error count.
3. Fail on a new `any`, a new `@ts-ignore`, or a rising suppression count.
4. Run the same command locally and in CI so a green laptop matches a green pipeline.

## Packages and Monorepos

Adopt per package, not all at once: a shared tsconfig with the strict flags, then one package at a time with its error count recorded. Keep the loose packages on the old config until they are ready; a partially strict workspace is still a strictness ratchet as long as the count of non-strict packages only goes down.

Never turn strictness off for a package to unblock a release; fix the errors or leave that package as it was.

## Stop Conditions

- The error count rises after a batch: revert the batch, not the flag.
- A class of errors needs a rewrite outside the migration's scope: record the count, leave the flag off, and open the work as its own change.
- The only available fix is a cast or a suppression: the boundary is still wrong; go back to the parser.
