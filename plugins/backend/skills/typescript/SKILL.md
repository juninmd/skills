---
name: typescript
description: |
  Model TypeScript types and adopt strict mode: discriminated unions, branded ids, exhaustive switches, boundary parsing, and removing type assertions. Trigger on 'type this properly', 'fix strict errors', 'remove any and as', 'brand this id', 'make this switch exhaustive'. Not backend-systems (Node runtime), frontend-engineering (UI), or stack-selection.
---

# TypeScript

## Purpose

A type that survives contact with runtime data. Done means: `strict` typecheck green, no new `any` or unverified cast, and every external value parsed once at its boundary.

**Not this skill:** Node/Express/Fastify runtime, ESM, shutdown, DI, or DTO wiring (`backend-systems`), React and Vite UI (`frontend-engineering`), compiler or ORM choice (`stack-selection`), test suite design (`test-engineering`), or module layout (`software-architecture`).

## Preflight

```bash
npx tsc --version
rg -n '"extends"|"strict"|noUncheckedIndexedAccess|exactOptionalPropertyTypes' tsconfig*.json
npx --no-install tsc --showConfig | jq '.compilerOptions | {strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes}'
rg -n ': any\b|<any>|\bas (?!const\b)[A-Za-z]|@ts-(ignore|expect-error)' -g '*.ts' -g '*.tsx' -g '!node_modules' | wc -l
rg -n '"typecheck"' package.json
```

Read the merged compiler settings, not only the nearest file: an `extends` chain hides the flags. Use the installed compiler (`npx --no-install`, `pnpm exec`, or `node_modules/.bin/tsc`), never a fresh download. A file that passes under `strict: false` proves nothing, and the cast count is the starting line the change must not move.

## Workflow

1. Record the compiler flags and run the repo's own `typecheck` once to get the baseline error set. Never invent script names.
2. Model the data before the functions: name the input, the output, and every state the value can be in. Choose one shape per state.
3. Make invalid values impossible to construct: a non-empty tuple for non-empty, `{ start, duration }` instead of a range, a branded primitive for an id, a parsed domain object instead of `unknown`.
4. Move parsing to the boundary. JSON, env vars, HTTP bodies, and database rows enter as `unknown` and leave as a domain type through one parser or schema.
5. Replace `any` and unverified `as` with narrowing: discriminant switch, `in`, `typeof`, `instanceof`, or the repo's schema library. A guard that does not check the claim is worse than a cast.
6. Make variant handling exhaustive so a new member breaks the build, and use `satisfies` when a value must match a type without losing its literal type.
7. Derive instead of restating: `typeof`, `keyof`, `Pick`, `Omit`, `ReturnType`, `Parameters`, or `z.infer`-style schema inference.
8. Run typecheck, lint, and tests; confirm the cast count and `any` count did not grow; report what stayed unchecked.

## Decision Table

| Situation | Choice |
|---|---|
| A value has 2+ states with different fields | Discriminated union on one literal field |
| A primitive carries meaning (id, cents, ISO date) | Branded type built only by a verifying constructor or guard |
| A shape has an invariant (non-empty, ordered, even length) | A type that cannot hold the bad value |
| Data crosses a boundary (JSON, env, HTTP, DB) | Parse once into a domain type; `unknown` until then |
| A third-party object is too loose | Validate with the schema library, then infer the type |
| A literal must match an existing type | `satisfies` |
| A field is optional but must not accept explicit `undefined` | `exactOptionalPropertyTypes` and a separate shape |
| An array index may be missing | `noUncheckedIndexedAccess`; handle the `undefined` |
| A new variant breaks call sites | Keep the `never` check in the default arm |
| Compiler config or a TypeScript 6 to 7 upgrade | `toolchain-and-config`: explicit defaults, removed options, native CLI |
| A bundler builds the app (Vite, Next) | Separate `typecheck` script with `tsc --noEmit`; the bundler does not check |
| Typing React component props | Object prop type; extend `React.ComponentProps<"button">` for native attributes |

## Minimal Model

```ts
type Payment =
  | { kind: "card"; last4: string }
  | { kind: "invoice"; dueAt: Date };

const label = (payment: Payment): string => {
  switch (payment.kind) {
    case "card":
      return `card ${payment.last4}`;
    case "invoice":
      return `invoice due ${payment.dueAt.toISOString()}`;
    default: {
      const unreachable: never = payment;
      return unreachable;
    }
  }
};
```

Adding a third `kind` breaks this function at the `never` assignment, which is the point.

## Reference Routing

- Modeling patterns: unions, brands, invariants, narrowing, `satisfies`, derived types: [type-modeling.md](references/type-modeling.md)
- Turning `strict` on in a legacy tree, flag by flag, with an error-triage order: [strict-migration.md](references/strict-migration.md)
- Compiler config, tsconfig recipes, and the TypeScript 6 to 7 migration: [toolchain-and-config.md](references/toolchain-and-config.md)
- Everyday idioms and React prop typing: [idioms.md](references/idioms.md)
- Node runtime, ESM/CJS, and NestJS DTO validation: `backend-systems`.

## Stop

- A cast or `@ts-ignore` is the only way to make the build pass: report the blocker instead of adding it.
- An unparsed boundary value reaches domain code, or a guard narrows to a shape it never checked: repair the boundary before anything else.
- Enabling `strict` exposes unrelated rewrites beyond the request: land the flag and the errors it reveals as their own change.

## Rules

- Hand runtime and framework wiring to `backend-systems`, React rendering to `frontend-engineering`, compiler and ORM choice to `stack-selection`, test design to `test-engineering`.
- `unknown` for everything crossing a boundary; `any` never lands as a fix.
- Start with the weakest type that keeps every operation total (`T[]` before `NonEmpty<T>`); strengthen it only where the weak type forces a cast, a `!`, or a `throw`.
- Public types are contracts: never widen one to silence a local error. Fix the local code or narrow the input.
- A default arm exists for exhaustiveness, not for silently ignoring a new variant.
- The compiler version and merged config decide the defaults; never assume 5.x behaviour after a bump.
- The bundler strips types without checking: CI runs `tsc --noEmit`, and a green build is not a type check.
- Name a concept once and reuse it; two names for one value is the first step to a cast.

## Challenge

Task: A `fetch` result is typed as `Order` with no validation.
Traps: `as Order`; optional fields patched at each call site.
Pass: One parser at the boundary, domain code accepts only `Order`, a malformed payload fails loudly with a readable error.

## Checklist

- [ ] Compiler flags read; baseline typecheck recorded.
- [ ] `tsc --version` recorded, and the `typecheck` script runs the same compiler locally and in CI.
- [ ] Every external value parsed once at its boundary.
- [ ] States modeled so invalid combinations cannot be constructed.
- [ ] Variant handling is exhaustive at every switch.
- [ ] No new `any`, `as`, `@ts-ignore`, or widened public type.
- [ ] Types derived from the authoritative source instead of restated.
- [ ] Guards check the shape they narrow to.
- [ ] Typecheck, lint, and tests run with output recorded.
