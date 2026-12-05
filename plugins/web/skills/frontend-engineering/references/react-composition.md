# React Composition and Component API Design

Use when designing or reviewing a component's public API: prop shape, compound components, slots, and provider boundaries. Token architecture belongs to [design-systems](design-systems.md), base primitives to [shadcn-integration](shadcn-integration.md), state modeling to [state-recipes](state-recipes.md), and render cost to [frontend-optimization](frontend-optimization.md).

## Contents
- Choose the pattern
- Variants instead of booleans
- Compound components
- Provider interfaces
- Children and slots
- Context and prop drilling
- TypeScript props
- Migration table
- Stop

## Choose the pattern
| The consumer needs to… | Use | Do not |
|---|---|---|
| Pick one of a fixed set of appearances | a small `variant` union (`variant="primary" \| "danger"`) | three or more booleans |
| Assemble a structure the component owns | compound components with shared context (`Tabs`, `Tabs.List`, `Tabs.Panel`) | a props object that mirrors the DOM |
| Inject one region, with no data coming back | `children` or a named slot prop (`header={<Search />}`) | a `renderHeader` callback |
| Render a region from data the parent owns | a render prop (`renderItem={(item) => …}`) | cloning children to inject props |
| Share state between distant descendants | a provider plus a hook (`useProject()`) | threading callbacks through five components |
| Vary only the element or class | `className` or an explicit wrapper component | a component per visual tweak |

## Variants instead of booleans
Boolean props multiply into illegal combinations and force every consumer to know the implementation.

```tsx
// Wrong: 2^3 combinations, most of them meaningless
<Button isPrimary isLarge isOutline label="Save" />

// Right: one axis per decision, exhaustive in the type
type ButtonProps = React.ComponentProps<"button"> & {
  variant?: "primary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
};

export function Button({ variant = "primary", size = "md", className, ...rest }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...rest} />;
}

<Button variant="primary" size="lg">Save</Button>
```

- Two independent booleans are already four states; a named union makes the valid states visible at the call site and lets `switch` exhaustiveness catch a new case.
- Keep the union small and intent-named (`danger`, not `red`). Appearance names become false at the first rebrand and then cannot change without a breaking release. Naming policy: [design-systems](design-systems.md).
- Use explicit variant components only when the markup differs structurally; otherwise the union avoids duplicate component trees.

## Compound components
A compound component puts the shared state in a context and exposes small parts as properties of the root. The consumer reads as markup, and the component keeps control of layout and accessibility.

```tsx
const TabsContext = React.createContext<{ value: string; setValue: (next: string) => void } | null>(null);

function TabsRoot({ value, setValue, children }: { value: string; setValue: (next: string) => void; children: React.ReactNode }) {
  // Stable identity is semantically required for a context value.
  const contextValue = React.useMemo(() => ({ value, setValue }), [value, setValue]);
  return <TabsContext value={contextValue}>{children}</TabsContext>;
}

function TabList({ children }: { children: React.ReactNode }) {
  return <div role="tablist">{children}</div>;
}

function Tab({ id, children }: { id: string; children: React.ReactNode }) {
  const tabs = React.use(TabsContext);
  if (!tabs) throw new Error("Tab must be rendered inside Tabs");
  return <button role="tab" aria-selected={tabs.value === id} onClick={() => tabs.setValue(id)}>{children}</button>;
}

const Tabs = Object.assign(TabsRoot, { List: TabList, Tab });
```

- Throw a clear error when a part renders outside its root; a silent `null` hides the mistake until QA.
- Keep the context value stable: an object literal rebuilt on every render re-renders every consumer. Lift the state to the nearest common owner and memoize only when the value identity matters.
- React 19: use `<Context value>` and let parts receive `ref` as a normal prop. Do not add `forwardRef` to new parts.
- Do not expose internals to make composition possible. If a consumer needs the internal `setValue`, add a named part or a render prop, not the raw state object.

## Provider interfaces
Lift feature state into one provider and expose a stable contract: `{ state, actions, meta }`. UI components then read the contract instead of owning the logic, so the same state can drive a dialog, a page, and a test without a DOM.

```tsx
type Projects = {
  state: { status: "idle" | "loading" | "ready"; items: Project[] };
  actions: { refresh: () => Promise<void>; select: (id: string) => void };
  meta: { selectedId: string | null; canEdit: boolean };
};

function useProjects(): Projects {
  const value = React.use(ProjectsContext);
  if (!value) throw new Error("useProjects must be used inside ProjectsProvider");
  return value;
}
```

- Put policy in the provider (permissions, refresh, optimistic update) and leave rendering in the consumer. Business rules in JSX cannot be tested without a browser.
- Split read and write contexts only when a write-heavy consumer would otherwise re-render the read-only tree; measure before adding the second provider.
- The provider is not a global store. Scope it to the feature route; a provider at the app root makes every consumer subscribe to every change.

## Children and slots
Prefer `children` when no data flows back from the parent. It keeps the child out of the parent's render path and lets the consumer use its own component.

```tsx
// Wrong: a render prop for a static region
<Card renderHeader={() => <h2>Billing</h2>} />

// Right: a slot, or plain children
<Card header={<h2>Billing</h2>}><PaymentForm /></Card>
```

Use a render prop only when the parent supplies data the child must render per item:

```tsx
<List items={invoices} renderItem={(invoice) => <InvoiceRow invoice={invoice} />} />
```

- Do not clone children to inject props (`React.cloneElement`). It breaks when the child is wrapped, memoized, or a fragment; pass a slot instead.
- Slots are props, so name them for the region (`header`, `footer`, `actions`), not for the element (`div`, `span`).
- A component that renders `children` in two places cannot know which one the consumer meant; require separate slot props instead.

## Context and prop drilling
- Two levels of prop passing is fine; above that, first try `children` composition, then context. Context is for state that is genuinely ambient to a subtree, not for avoiding one prop.
- Do not put local UI state in a global context. A dropdown's open flag in app context re-renders the app on every click; keep it in the dropdown.
- Context changes re-render every consumer. Split a fast-changing value from a stable one, or pass the value through `children` when only one subtree needs it.
- Provide a `null` default and throw from the hook, so a missing provider fails at the call site with a useful message.

## TypeScript props
Extend the underlying element's props instead of redeclaring `className`, `style`, `onClick`, and ARIA attributes:

```tsx
type CardProps = React.ComponentProps<"div"> & { variant?: "raised" | "flat" };

export function Card({ variant = "flat", className, ...rest }: CardProps) {
  return <div className={cn("rounded-lg", variant === "raised" && "shadow-md", className)} {...rest} />;
}
```

- Spread `{...rest}` after the props the consumer may override and before the ones the component must win. The order is the API contract.
- Destructure `className` and merge it with `cn()`; a plain `className={className}` drops the component's own classes.
- Do not spread arbitrary props onto a DOM node when the component also owns behavior (for example a `button` that manages `type`); list the supported props and forward the rest deliberately.
- Generic polymorphic components are expensive to type correctly. Prefer a slot or a small wrapper until a real second use case exists.

## Migration table
| Old form | New form | Trap |
|---|---|---|
| `<Button isPrimary isLarge />` | `<Button variant="primary" size="lg" />` | keep the old booleans as deprecated aliases for one release |
| `<Card renderHeader={() => <Header />} />` | `<Card header={<Header />} />` | render props still needed when the parent supplies data |
| `<Tabs items={tabs} active={id} onChange={fn} />` | `<Tabs><Tabs.List>…` | the root must own the value or accept it controlled |
| `React.forwardRef(function Card(props, ref) {…})` | `function Card({ ref, ...props })` | React 19 only; 18 still needs `forwardRef` |
| `<Context.Provider value={…}>` | `<Context value={…}>` | React 19 only |
| Prop drilling five levels | provider plus `useX()` | do not move purely local state into it |

## Stop
- A component has more than three boolean appearance props. Stop and collapse them into a union before adding a fourth.
- A compound part can render outside its root without an error. Add the guard.
- The context value is a fresh object, array, or inline function on every render and consumers are re-rendering. Stabilize or restructure it.
- A `renderX` prop receives no arguments and returns static JSX. Replace it with a slot or `children`.
- The patch reaches for `forwardRef` or `<Context.Provider>` in a React 19 codebase. Use the current API.

## Sources
- Vercel composition-patterns - https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns - boolean-prop collapse, compound components, provider interfaces, and slot-versus-render-prop rules adapted in own words (MIT).
- React: Passing Data Deeply with Context - https://react.dev/learn/passing-data-deeply-with-context - provider scope and the cost of context changes.
- React: Passing Props to a Component - https://react.dev/learn/passing-props-to-a-component - `children` and slot composition.
- React: `useContext` - https://react.dev/reference/react/useContext - consumer updates and the null-provider guard.
