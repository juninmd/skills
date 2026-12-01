# Type Modeling Patterns

Open when choosing a shape for a value, deciding between a union and a wide object, or replacing a cast with a checked narrowing.

## Contents

- Choose the States First
- Discriminated Unions
- Branded Primitives
- Invariants in the Type
- Boundary Parsing
- Narrowing Ladder
- Literal Types and `satisfies`
- Derived Types
- Optional, `undefined`, and `null`
- Results Instead of Throws
- Generics That Earn Their Place

## Choose the States First

List what the value can be before listing its fields. Two states with different fields become two union members, not one object with optional fields. If every function immediately checks `if (!x.field)`, the model already disagrees with the data.

A union member carries only the fields that are true in that state. A shared field belongs on every member or in a common base type.

## Discriminated Unions

One literal field names the state; TypeScript narrows on it everywhere.

```ts
type Job =
  | { status: "queued"; enqueuedAt: Date }
  | { status: "running"; startedAt: Date; workerId: string }
  | { status: "failed"; error: string; attempts: number };

const describe = (job: Job): string =>
  job.status === "queued"
    ? `queued since ${job.enqueuedAt.toISOString()}`
    : job.status === "running"
      ? `running on ${job.workerId}`
      : `${job.error} after ${job.attempts} attempts`;
```

Rules that keep this usable: the discriminant is a literal union, not `string`; no member carries `status: "queued"` plus `startedAt`; a new member is added in one place.

## Branded Primitives

An id is a string until the compiler cannot confuse it with another string. The brand comes from a constructor that checks the value, never from a bare assertion.

```ts
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

type UserId = Brand<string, "UserId">;

const toUserId = (value: string): UserId => {
  if (!/^usr_[0-9a-f]{16}$/.test(value)) throw new Error(`invalid user id: ${value}`);
  return value as UserId; // the only cast, after the check
};

const loadUser = (id: UserId) => id; // a raw string no longer compiles
```

Keep the cast inside the constructor and nowhere else. A brand protects against mix-ups, not against a wrong value: validation still happens once, at the constructor.

## Invariants in the Type

Some rules belong in the type instead of a runtime guard: a list with at least one item, an even-length list, or a start plus a duration instead of two ends.

```ts
type NonEmpty<T> = readonly [T, ...T[]];
type Span = { start: number; duration: number }; // span() rejects a negative duration
```

If the invariant needs a computation to check (sums, sorted order, uniqueness), a constructor function that returns the refined type is the boundary; callers never build the shape by hand.

## Boundary Parsing

Everything from outside the program is `unknown` until one function proves otherwise. That function returns a domain type or throws a readable error.

```ts
type Invoice = { id: string; cents: number; dueAt: Date };

const isInvoice = (value: unknown): value is Invoice => {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    Number.isInteger(candidate.cents) &&
    candidate.dueAt instanceof Date
  );
};
```

Prefer the repository's schema library when one exists: parse and infer the type from the schema instead of hand-writing a property-by-property guard. Either way, parsing happens once: after the boundary, the domain type is trusted.

`Date` survives `JSON.parse` as a string; either parse it at the edge or keep the wire type in a separate `…Wire` shape. Do not let a `string` typed as `Date` travel inward.

## Narrowing Ladder

Use the strongest check that states the claim:

1. Discriminant switch on a literal field.
2. `in` when the field's presence is the fact.
3. `typeof` and `instanceof` for primitives, arrays, dates, maps.
4. A user-defined guard named `isX` or `hasX` that verifies the shape.
5. A schema parse that returns the type.
6. `as` only after one of the above, with a comment naming the fact.

A guard that returns `true` on a shape it did not check is a lie the compiler believes; it is worse than a cast because the next reader trusts the name.

## Literal Types and `satisfies`

`as const` keeps literals; `satisfies` checks a value against a type without widening it.

```ts
type Route = { path: string; roles: readonly ("admin" | "member")[] };
const routes = {
  billing: { path: "/billing", roles: ["admin"] },
  profile: { path: "/profile", roles: ["admin", "member"] },
} satisfies Record<string, Route>;
```

Use `satisfies` for config tables, route maps, and theme tokens: a typo fails the build and the literal keys stay available for indexing.

## Derived Types

Derive before declaring: `typeof` a runtime value (schemas, defaults, lookup tables), `Pick`/`Omit` for API subsets, `ReturnType`/`Parameters`/`Awaited` for function contracts, `keyof typeof` for key unions, `ComponentProps` for wrapper props. A second declaration of the same shape drifts on the next change.

```ts
const defaults = { retries: 3, timeoutMs: 5_000 };
type RetryConfig = Partial<Record<keyof typeof defaults, number>>; // { retries?: number; timeoutMs?: number }
type RetryKey = keyof typeof defaults; // "retries" | "timeoutMs"
```

Do not derive a config type from `as const` when callers may pass other values: the literals `3` and `5_000` would be the only accepted numbers.

## Optional, `undefined`, and `null`

`field?: T` means "absent or `T`", and with `exactOptionalPropertyTypes` it stops accepting an explicit `undefined` unless the type says so. Decide which the domain needs: absent (the key is missing) and `undefined` (a value was set to nothing) are different facts.

For `null`, pick one meaning per codebase: "known to be empty" usually, with `undefined` for "unknown". Then be consistent, because a mix forces checks that only look thorough.

## Results Instead of Throws

Expected failures (validation, not-found, conflict) read better as a union than as an exception; unexpected failures stay exceptions.

```ts
type Parsed<T> =
  | { ok: true; value: T }
  | { ok: false; error: { field: string; reason: string } };
```

Callers must handle both arms, which is the point. Reserve `throw` for programmer errors and infrastructure failure.

## Generics That Earn Their Place

A generic is a relationship between types, not a way to avoid writing two functions. If `T` appears once in the signature, delete the generic and take the concrete type. If it appears twice, name the constraint: `<T extends { id: string }>` documents what the function needs better than `T` alone.

Do not add a generic parameter for a type the caller never varies; that is a type parameter pretending to be configuration.
