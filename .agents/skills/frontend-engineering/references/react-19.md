# React 19 APIs and Effect Discipline

Use when the repository runs React 19 and the task touches forms, data fetching, Effects, or memoization. Read the installed `react` version first: every API below has a minimum minor. Runtime optimization order belongs to [frontend-optimization](frontend-optimization.md); component API shape belongs to [react-composition](react-composition.md).

## Contents
- Version gate
- Rules of React
- Actions and form state
- `use()` and context
- Effect discipline
- `useEffectEvent`
- React Compiler 1.0
- Anti-patterns
- Stop

## Version gate
| API | Minimum `react` |
|---|---|
| Actions, `useActionState`, `useOptimistic`, `useFormStatus`, `use()`, `ref` as a prop, `<Context value>`, hoisted `<title>`/`<meta>`/`<link>` | 19.0 |
| `<Activity mode="visible" \| "hidden">`, `useEffectEvent` | 19.2 |
| Stable `<ViewTransition>`, Fragment refs (`<Fragment ref={fn}>`), `use(browser())` from `react-dom`, Trusted Types, Context rendered directly in Server Components | 19.3 |

On 18.x this file does not apply: keep `forwardRef`, `Context.Provider`, and the existing hooks. Read the lockfile, not `package.json` ranges, to learn the installed minor.

## Rules of React
- Components and hooks stay pure: same inputs, same output. Do not mutate props, state, or a value read during render; put side effects in event handlers or Effects.
- React calls components and hooks. Never call a component as a function (`Card()`), and never pass a hook around as a value.
- Call hooks only at the top level of a component or a custom hook: no hooks in conditions, loops, nested functions, or after an early return. `use()` is the deliberate exception.
- A component defined inside another component is a new type every render; move it to module scope and pass data through props.

## Actions and form state
An Action is a function passed to `<form action={fn}>` or awaited inside `startTransition(async () => { await saveProfile(name); })`. `useActionState(action, initialState)` returns `[state, formAction, isPending]`; the action receives `(previousState, formData)`.

```tsx
import { useActionState } from "react";

type State = { error?: string };

async function updateProfile(_prev: State, formData: FormData): Promise<State> {
  const name = String(formData.get("name") ?? "");
  if (name.length < 2) return { error: "Name is too short." };
  await saveProfile(name);
  return {};
}

export function ProfileForm() {
  const [state, formAction, isPending] = useActionState(updateProfile, {});
  return (
    <form action={formAction}>
      <input name="name" disabled={isPending} />
      {state.error ? <p role="alert">{state.error}</p> : null}
      <button disabled={isPending}>{isPending ? "Saving…" : "Save"}</button>
    </form>
  );
}
```

- `useFormStatus()` comes from `"react-dom"` and reports the nearest **parent** `<form>`. Call it in a child of the form, never in the component that renders the `<form>`, or `pending` is always `false`.

```tsx
// Wrong: same component that renders the form; reads the wrong boundary
function Form() {
  const { pending } = useFormStatus();
  return <form><button disabled={pending}>Save</button></form>;
}

// Right: child of the form
function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Saving…" : "Save"}</button>;
}
function Form() {
  return <form action={save}><SubmitButton /></form>;
}
```

- `useOptimistic(value, reducer?)` returns `[optimisticValue, addOptimistic]`. The optimistic value reverts when the Action settles; do not add a second state to undo it. Snapshot-and-rollback for non-Action mutations is in [state-recipes](state-recipes.md).
- Read `isPending` from `useTransition` to keep the previous UI visible while a transition runs; `startTransition(async () => { await save(); })` is an Action, not a render-phase call.
- Return expected validation failures as state; throw only for the unexpected. A `'use server'` action is still a public endpoint — see [frontend-optimization](frontend-optimization.md).

## `use()` and context
`use(promise | context)` is the exception to the hook rules: it may run after an early return and inside a condition.

- A promise passed to `use` must be created outside render and stay stable across re-renders. In a client component, creating it during render is a bug: every render produces a new promise and Suspense restarts.

```tsx
// Wrong: a new promise every render
function UserCard({ id }: { id: string }) {
  const user = use(fetchUser(id));
  return <p>{user.name}</p>;
}

// Right: create the promise once on the server and pass it down
async function UserPage({ id }: { id: string }) {
  const userPromise = fetchUser(id);
  return (
    <Suspense fallback={<UserSkeleton />}>
      <UserCard userPromise={userPromise} />
    </Suspense>
  );
}
function UserCard({ userPromise }: { userPromise: Promise<User> }) {
  const user = use(userPromise);
  return <p>{user.name}</p>;
}
```

- `<Context value={...}>` replaces the older `<Context.Provider value={...}>`.
- `ref` is a regular prop on function components. New code does not need `forwardRef`.
- `preload` and `preinit` from `react-dom` warm a resource before render; use them instead of a hidden `<link>` hack.

## Effect discipline
Use an Effect only to synchronize with an external system (a subscription, the DOM, a network connection). Everything in the table is an Effect that should be deleted.

| Symptom | Fix |
|---|---|
| `useEffect` computes a value from props or state | compute during render; no extra render, no stale frame |
| Effect copies props into state on change | give the component `key={id}` and read the prop |
| Effect handles a click, submit, or hover | run the logic in the event handler |
| Effect chains state updates | update both values in the same handler |
| Effect notifies the parent | call the `onChange` prop in the event handler |
| Effect fetches on mount | framework loader, query library, or `use` with Suspense; otherwise add cleanup |

```tsx
useEffect(() => {
  const controller = new AbortController();
  loadOrders(controller.signal).then(setOrders).catch((error: unknown) => {
    if (error instanceof Error && error.name !== "AbortError") setError(error);
  });
  return () => controller.abort();
}, []);
```

## `useEffectEvent`
`useEffectEvent(fn)` reads the latest props and state from inside an Effect without making the Effect re-run when they change. Typical use: an analytics or notification callback owned by a connection Effect.

```tsx
const onConnected = useEffectEvent(() => {
  logAnalytics("connected", { roomId, userId });
});

useEffect(() => {
  const connection = createConnection(roomId);
  connection.on("connected", () => onConnected());
  connection.connect();
  return () => connection.disconnect();
}, [roomId]);
```

- Call it only from Effects or other Effect Events in the same component. Never during render, from an event handler, or through a child's prop.
- Never put it in a dependency array; `eslint-plugin-react-hooks` errors with "Functions returned from useEffectEvent must not be included in the dependency array".
- Requires the current `eslint-plugin-react-hooks`.

## React Compiler 1.0
The compiler memoizes components and hooks at build time. Install it as a dev dependency, not a runtime one:

```bash
npm install -D babel-plugin-react-compiler@latest
```

- It must run **first** in the Babel pipeline.
- Vite with `@vitejs/plugin-react` >= 6:

```ts
import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
});
```

- Older `@vitejs/plugin-react`: `react({ babel: { plugins: ["babel-plugin-react-compiler"] } })`.
- Verify the "Memo ✨" badge on a component in React DevTools, then run the production build and the test suite. A lint error makes the compiler skip that component. Skipping is safe, so do not block the build on it.
- React 17 and 18 are supported through the compiler's `target` option; 19 is the default path.
- Opt out one component with `"use no memo"` at the top of its body. Under `compilationMode: "annotation"`, opt in with `"use memo"`.
- ESLint: `eslint-plugin-react-hooks@latest`, `recommended-latest` preset. It covers purity, refs, immutability, `set-state-in-effect`, `set-state-in-render`, `static-components`, `preserve-manual-memoization`, and `incompatible-library`.

Memoization policy with the compiler on:

| Situation | Action |
|---|---|
| `useMemo`/`useCallback`/`memo` added only "for performance" | stop adding; the compiler handles it |
| Stable identity is semantically required (an Effect dependency, a value passed to a non-compiled library) | keep the hook |
| Existing manual memo already ships | keep it; removing changes the compiled output |
| Test coverage is thin | pin the exact compiler version, roll out directory by directory, build and test each step |
| A component is incompatible | leave it uncompiled with `"use no memo"`; do not rewrite it just to satisfy the compiler |

## Anti-patterns
| Wrong | Right | Why |
|---|---|---|
| Component defined inside another component | move it to module scope | remounts and loses state every render (`static-components`) |
| `use()` on a promise created in render | pass a stable promise from a Server Component or cache | Suspense loops |
| `useFormStatus` beside the `<form>` | call it in a child component | reads the parent form |
| `forwardRef` in new code | `ref` as a prop | Legacy API in React 19 |
| `<Context.Provider>` in new code | `<Context value>` | current API |
| `useEffect` + `setState` for derived data | compute during render | extra render and a disagreeing frame |
| `useMemo` sprinkled under the compiler | delete the redundant memo | no benefit, more code |
| Effect Event in a dependency array | omit it | lint error; it is not a dependency |
| `state.items.push(item)` | `setItems([...items, item])` | mutating state skips the render |
| `key={index}` on a reorderable list | `key={item.id}` | index keys attach state to the wrong row |
| Inline object/array default props | hoist the constant | breaks memo outside the compiler |

## Stop
- The repo is on React 18 or older and the patch uses React 19 APIs. Stop and either upgrade deliberately or use the 18-compatible form.
- A promise reaches `use()` from render-time code with no cache or server owner. Stop; it will loop or leak.
- The compiler is enabled and the patch adds manual memoization "just in case". Remove it before review.
- A lint error is suppressed to make the compiler accept a component. Fix the component or opt it out explicitly.

## Sources
- React 19.3 release - https://react.dev/blog/2026/09/09/react-19-3 - `<ViewTransition>`, Fragment refs, `use(browser())`, Trusted Types, Server Component Context.
- React 19.2 release - https://react.dev/blog/2025/10/01/react-19-2 - `<Activity>` and `useEffectEvent`.
- React 19 release - https://react.dev/blog/2024/12/05/react-19 - Actions, `useActionState`, `useOptimistic`, `useFormStatus`, `use()`, ref as a prop, `<Context value>`, metadata hoisting.
- React Compiler 1.0 - https://react.dev/blog/2025/10/07/react-compiler-1 - compiler behavior and the memoization policy.
- React Compiler installation - https://react.dev/learn/react-compiler/installation - Babel-first requirement, Vite wiring, DevTools badge, opt-in and opt-out directives, ESLint preset.
- Rules of React - https://react.dev/reference/rules - pure components, hook call rules, component identity.
- You Might Not Need an Effect - https://react.dev/learn/you-might-not-need-an-effect - effect-removal decision table.
- `useEffectEvent` reference - https://react.dev/reference/react/useEffectEvent - allowed call sites and dependency-array rule.
- Vercel react-best-practices - https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices - effect discipline and memoization ideas adapted in own words (MIT).
