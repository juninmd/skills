# TypeScript Idioms

Open when writing everyday TypeScript, choosing between `interface` and `type`, or typing React component props. Rendering, styling, hydration, and accessibility stay in `frontend-engineering`; this file stops at the type.

## Contents

- Declaration Forms
- Literals and Inference
- Values From Outside
- Objects, Keys, and Imports
- Scoped Cleanup
- React Props
- Sources

## Declaration Forms

- `interface` for object shapes others extend; `type` for unions, mapped, conditional, and tuple types. Both erase at runtime, so pick by capability, not habit.
- Do not use `enum`. A string-literal union or an `as const` object is smaller, safer, and required under `erasableSyntaxOnly`.

```ts
enum Status { Idle, Busy } // wrong: type stripping cannot emit it
const StatusMap = { Idle: "idle", Busy: "busy" } as const; // right
type Status = (typeof StatusMap)[keyof typeof StatusMap];
```

- Annotate the return type on an exported function (`function totalCents(lines: Line[]): number`); it keeps the public contract stable and speeds declaration emit. Let locals infer.

## Literals and Inference

- `satisfies` checks a literal against a type without widening it, so typos fail the build and literal keys stay indexable.

```ts
type Route = { path: `/${string}`; auth: boolean };
const routes = {
  home: { path: "/", auth: false }, billing: { path: "/billing", auth: true },
} satisfies Record<string, Route>;
```

- `as const` freezes literals for tuples and unions; without it `const sizes = ["sm", "md", "lg"]` is `string[]`.

```ts
const sizes = ["sm", "md", "lg"] as const;
type Size = (typeof sizes)[number];
```

- A `const` type parameter keeps literal inference through a function call; `NoInfer<T>` stops a fallback argument from widening the primary inference.

```ts
declare function tuple<const T extends readonly unknown[]>(items: T): T;
declare function pick<T>(items: T[], fallback: NoInfer<T>): T;
```

- If `T` appears once in the signature, delete the generic and take the concrete type.

## Values From Outside

- A `catch` binding is `unknown` under `strict`; narrow before use.

```ts
try { await save(order); } catch (error) {
  throw error instanceof Error ? error : new Error(String(error));
}
```

- `JSON.parse` and `response.json()` return untyped data; validate at the boundary per [type-modeling.md](type-modeling.md) instead of annotating the result.
- `any` belongs only on a commented boundary line that the parser turns into a domain type before it travels inward.

## Objects, Keys, and Imports

- `Object.keys` returns `string[]` by design. Use `Object.entries`, or a typed helper, instead of casting the key back at every call site.

```ts
for (const [key, value] of Object.entries(config)) console.log(key, value);
```

- Never use `Function`, `Object`, or `{}` as a type: use `() => void`, `Record<string, unknown>`, or `object`.
- `import type` for type-only imports; inline `type` when mixing a type with values. Under `verbatimModuleSyntax` imports are emitted exactly as written, so a type imported without `type` is a compile error instead of a silent runtime import.

```ts
import type { Order } from "./order.js";
import { createOrder, type OrderInput } from "./order.js";
```

## Scoped Cleanup

- `using` releases a value at scope exit (TypeScript 5.2); the value implements `Disposable`, or `AsyncDisposable` with `await using`.

```ts
declare class TempFile implements Disposable { [Symbol.dispose](): void; }
{
  using file = new TempFile();
}
```

## React Props

- Type props as an object; `children` is `React.ReactNode`, not `React.ReactElement`.
- Extend a native element with `React.ComponentProps<"button">` instead of redeclaring `onClick`, `disabled`, `type`, and `aria-*`.
- In React 19 `ref` is a normal prop, so `ComponentProps<"button">` already includes it and no `forwardRef` wrapper is needed.

```tsx
type ButtonProps = React.ComponentProps<"button"> & {
  variant?: "primary" | "ghost";
};

export function Button({ variant = "primary", className, ...rest }: ButtonProps): React.ReactElement {
  return <button className={["btn", variant, className].filter(Boolean).join(" ")} {...rest} />;
}
```

- Event handlers take the React event type: `(event: React.ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)`.
- Prefer a plain function with typed props over `React.FC`: it supports generic components, which `React.FC` cannot express.
- Model exclusive variants as a discriminated union, not a combination of booleans.

```tsx
type AlertProps =
  | { tone: "info"; message: string }
  | { tone: "error"; error: Error; retry: () => void };
```

- A generic component earns its parameter when the item type varies across call sites.

```tsx
function List<T>({ items, getKey, render }: {
  items: T[];
  getKey: (item: T) => string;
  render: (item: T) => React.ReactNode;
}) {
  return <ul>{items.map((item) => <li key={getKey(item)}>{render(item)}</li>)}</ul>;
}
```

- `useState<Item | null>(null)` when `null` is a meaningful empty state; inference from the initial `null` alone gives only `null`.

## Sources

- TypeScript Handbook - https://www.typescriptlang.org/docs/handbook/2/everyday-types.html - declaration forms, narrowing, and generic constraints
- TypeScript 5.2 release notes - https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html - `using` and `Disposable`
