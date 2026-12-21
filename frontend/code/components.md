# Components

Applies to all three stacks. Read [`../conventions.md`](../conventions.md) first. Naming details live in [`naming.md`](./naming.md); the full memoization rule lives in [`../performance.md`](../performance.md).

## File-per-component and exports

- A file MUST hold one component. The parts of a compound component are the one exception (see [Component structure](#component-structure)).
- The filename MUST be kebab-case and the component identifier PascalCase (see [`naming.md`](./naming.md)).
- Components MUST use named exports. MUST NOT use default exports.
- Exception: a file that the framework loads by convention MUST default-export, because the framework requires it. The stack subsections below list these files.

```tsx
// ✅ order-summary.tsx -> PascalCase identifier, named export
export function OrderSummary({ order }: OrderSummaryProps) {
  return <section>{order.reference}</section>;
}
```

```tsx
// ❌ default export, filename/identifier mismatch
// file: OrderSummary.tsx
export default function order_summary() {}
```

### Stack A

- Files that Next.js loads by convention MUST default-export: `page`, `layout`, `template`, `default`, `error`, `global-error`, `not-found`, `loading`.

### Stack B

TanStack Router route files export `Route` as a named export, so the exception does not arise. On TanStack Start, `src/server.ts` default-exports the server entry, which Start requires; it holds no component.

### Stack C

- Route and layout files in `src/app` MUST default-export. They MAY also named-export `ErrorBoundary` and `unstable_settings`.
- The default-exported route component SHOULD be named `<Name>Route` and render a feature screen (example in [`../architecture/expo-react-native.md`](../architecture/expo-react-native.md)).

## Component categories

Every component belongs to one of four buckets. Import direction flows one way: `page` -> `feature` -> `ui`, with `layout` alongside.

- **ui** (`shared/components/ui/`): registry primitives and presentational components. No app data, no stores, no queries. Props in, markup out.
- **feature** (`features/<feature>/`): feature-aware components. MAY read state and server data, compose `ui/` pieces.
- **layout** (`shared/components/layout/`): structural shells (headers, sidebars, page frames). Composition only.
- **page**: route entry (the route file for your stack). Thin. Composes features and wires data.

Rules:

- A component in `shared/components/ui/` MUST NOT import from `features/`, read a store, or call a query hook.
- A page MUST NOT contain business logic or markup that belongs in a feature.

```tsx
// ❌ ui/ primitive reaching into app data
// shared/components/ui/badge.tsx
import { useOrderStore } from "@/features/orders/store"; // forbidden in ui/
export function Badge() {
  const count = useOrderStore((s) => s.count);
  return <span>{count}</span>;
}
```

## Component structure

Categories say where a component lives. Structure says how its API is shaped, and there are two shapes. Every component is one of them. The two axes are independent: a `ui/` primitive and a feature component can each be either.

- **Compound**: a root plus named parts, exported together and composed by the caller (`Card`, `CardHeader`, `CardContent`). The caller decides which parts exist and in what order.
- **Unitary**: a single component with a fixed internal arrangement, configured by props. The component decides the layout; the caller fills it in.

Rules:

- A component whose internal arrangement varies between call sites MUST be compound.
- A component whose arrangement is the same everywhere it is used SHOULD be unitary. Splitting a fixed layout into parts moves work to every caller and buys nothing back.
- Behavior does not decide the structure. A compound root MAY own state, effects, and gestures, and share them with its parts through context.
- A vendored registry file MUST be left in the structure the registry ships it in. Adapt it by wrapping, not by flattening a compound into props or splitting a unitary component into parts.

### Signals that a unitary component has outgrown its props

Each of these is the caller asking for reach that the props do not give it. They are countable, which makes them reviewable.

- A component MUST NOT expose more than one `className`-suffixed prop beyond `className` itself. A second one means the caller is styling internals it cannot otherwise address, and those internals MUST become parts.
- A `ReactNode` prop other than `children` is a slot in disguise. Two or more of them SHOULD be parts.
- A boolean prop that adds or removes a whole region (`hideHeader`, `showFooter`) is also a slot in disguise. Two or more of them SHOULD be parts.

```tsx
// ❌ Escape hatches: these props exist only because the caller cannot reach the internals
type FilterPanelProps = {
  header: React.ReactNode;
  footer: React.ReactNode;
  hideHeader?: boolean;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
};
```

```tsx
// ✅ The same regions as parts: the caller composes them and styles what it owns
<FilterPanel>
  <FilterPanelHeader className="pb-2">Filters</FilterPanelHeader>
  <FilterPanelBody>{fields}</FilterPanelBody>
  <FilterPanelFooter>
    <Button onClick={handleApply}>Apply</Button>
  </FilterPanelFooter>
</FilterPanel>
```

### Writing a compound component

- Every part of one compound component MUST live in the root's file. This is the one exception to one component per file: the parts are a single component's API, not separate components.
- Parts MUST be named `<Root><Part>` and exported as named exports alongside the root.
- Parts MUST NOT be attached to the root as properties (`Card.Header = CardHeader`). Flat named exports match the registry and stay statically analyzable.
- A part MUST forward its typed rest props. On Stacks A and B it MUST also accept `className` and merge it last with `cn()`, like any shared component (see [`styling.md`](./styling.md)).
- A part SHOULD render a single element. Structure nested inside a part is structure the caller cannot reach, which is the problem being solved.
- Every part MUST carry `data-slot="<root>-<part>"` in kebab-case.
- Layout that depends on another part MUST be expressed against those slots (`has-data-[slot=card-footer]:pb-0`).
- The root MUST tolerate an absent part. MUST NOT assert that one was passed.
- State shared between parts MUST travel through a context created by the root.
- MUST NOT inject props into parts with `React.Children.map` and `cloneElement`. It breaks the moment a part is wrapped, reordered, or rendered by the caller's own component.
- A part that reads the root's context MUST throw when rendered outside its root, and the message MUST name the root so the caller knows what to wrap it in.

```tsx
// ✅ filter-panel.tsx: root and all four parts in one file, each part owning one slot
type FilterPanelProps = React.ComponentProps<"div">;

// A footer sits flush at the bottom, so its presence removes the root's own padding
export function FilterPanel({ className, ...rest }: FilterPanelProps) {
  return (
    <div
      data-slot="filter-panel"
      className={cn(
        "flex flex-col rounded-lg border py-4 has-data-[slot=filter-panel-footer]:pb-0",
        className,
      )}
      {...rest}
    />
  );
}

type FilterPanelHeaderProps = React.ComponentProps<"div">;

export function FilterPanelHeader({
  className,
  ...rest
}: FilterPanelHeaderProps) {
  return (
    <div
      data-slot="filter-panel-header"
      className={cn("flex items-center justify-between px-4", className)}
      {...rest}
    />
  );
}

// FilterPanelBody and FilterPanelFooter follow the same shape.
```

```tsx
// ❌ cloneElement: breaks as soon as a part is wrapped or comes from the caller's own component
<div>
  {React.Children.map(children, (child) =>
    React.cloneElement(child as React.ReactElement, { size }),
  )}
</div>
```

```tsx
// ✅ Context: parts read it wherever they sit in the tree
const FilterPanelContext = React.createContext<FilterPanelContextValue | null>(
  null,
);

function useFilterPanelContext() {
  const context = React.useContext(FilterPanelContext);
  if (!context)
    throw new Error("FilterPanel parts must render inside <FilterPanel>.");
  return context;
}
```

### Stack C (React Native)

- The composition rules above hold: parts, naming, one file, context, and the `cloneElement` ban. The web styling hooks do not.
- A part MUST accept `className` and merge it last with `cn()`, and MUST forward `style`, so the caller can override its styling (see [`styling.md`](./styling.md), Stack C).
- `ui/` primitives MUST come from `@rn-primitives` first, then the React Native Reusables CLI, and only then be hand-rolled.
- Each primitive MUST be one file with two layers: a module-private headless layer (state, accessibility, `@rn-primitives` wiring) and a `cva` skin that the file exports.
- `data-slot` does not transfer: RN has no DOM attributes and no attribute selectors, so one part cannot be styled by another part's presence.
- Presence-dependent layout MUST come from state the root already owns, or from a part registering itself through the root's context. MUST NOT inspect or clone `children` to detect which parts were passed.

## Props

- Props MUST be typed with a `type` named `XProps`, and SHOULD be destructured in the signature.
- MUST NOT spread an unknown object onto a DOM element. Spread only an explicit, typed rest for registry pass-through.
- Boolean props SHOULD default to `false`, named so that the default reads correctly (see [`naming.md`](./naming.md)).
- New components MUST NOT use `forwardRef`. React 19 passes `ref` as a regular prop, and `React.ComponentProps<"…">` already types it.

```tsx
// ✅ Named props type, explicit rest (ref included) forwarded to a registry primitive
type IconButtonProps = {
  label: string;
} & React.ComponentProps<typeof Button>;

export function IconButton({ label, ...rest }: IconButtonProps) {
  return <Button aria-label={label} {...rest} />;
}
```

```tsx
// ❌ forwardRef in new code: React 19 already passes ref as a prop
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, ...rest }, ref) => (
    <Button ref={ref} aria-label={label} {...rest} />
  ),
);
```

```tsx
// ❌ Spreading an unknown object onto the DOM
export function Card(props: Record<string, unknown>) {
  return <div {...props} />; // leaks arbitrary attributes, no type safety
}
```

## children over render props

- Composition SHOULD use `children`. A render prop SHOULD NOT be used unless the child needs arguments the parent computes.

```tsx
// ✅ children for plain composition
export function Panel({ children }: { children: React.ReactNode }) {
  return <div className="rounded border p-4">{children}</div>;
}

// ✅ render prop only because the child needs the row
export function List<T>({ items, renderItem }: ListProps<T>) {
  return <ul>{items.map(renderItem)}</ul>;
}
```

## Conditional rendering

- The left side of `&&` MUST be a real boolean. MUST NOT use `&&` on a number or string; `0` and `""` render as themselves.
- Either/or rendering SHOULD use a ternary, with `null` for the empty branch.
- Conditional JSX nested past one level SHOULD be extracted to a variable or an early return.

```tsx
// ✅ Real boolean, a guarded count, and a ternary for either/or
<>
  {isOpen && <Drawer />}
  {items.length > 0 && <List items={items} />}
  {user ? <Profile user={user} /> : <SignIn />}
</>
```

```tsx
// ❌ Number left of &&: renders "0" when the list is empty
<>{items.length && <List items={items} />}</>
```

## Memoization

React Compiler memoizes for you. The rule lives in [`../performance.md`](../performance.md) (Memoization and React Compiler).

- New code MUST NOT add `memo`, `useMemo`, or `useCallback` for performance, including around context values.

```tsx
// ✅ React 19 context provider; the compiler keeps the value stable
return <AuthContext value={{ user, signOut }}>{children}</AuthContext>;
```

```tsx
// ❌ Manual memoization the compiler already does
const value = useMemo(() => ({ user, signOut }), [user, signOut]);
return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
```

## Lists, keys, stable identity

- Keys MUST be stable domain IDs. MUST NOT use the array index, except for a provably static list that never reorders, filters, or inserts.
- TanStack Form array fields MAY key by index. The library addresses items by positional name (`emails[${index}]`) and has no per-item id (see [`forms-tanstack-form.md`](./forms-tanstack-form.md)).
- MUST NOT generate keys at render (`Math.random()`, `crypto.randomUUID()` inside `map`).

```tsx
// ✅ Stable domain id
<ul>
  {orders.map((order) => (
    <OrderRow key={order.id} order={order} />
  ))}
</ul>
```

```tsx
// ❌ Index key on a reorderable list: state attaches to the wrong row
<ul>
  {orders.map((order, i) => (
    <OrderRow key={i} order={order} />
  ))}
</ul>
```

### Stack C

- A virtualized list MUST set `keyExtractor` to return a stable domain id. The index rules above apply unchanged.

```tsx
// ✅ keyExtractor returns the domain id
<FlatList
  data={orders}
  keyExtractor={(order) => order.id}
  renderItem={({ item }) => <OrderRow order={item} />}
/>
```

## Inline event handlers

- Inline arrow handlers MAY be used.
- A handler whose body exceeds one or two lines, or that is reused, SHOULD be extracted to a named `handleX` function.

```tsx
// ✅ Inline for trivial, named for real logic
<button onClick={() => setOpen(true)}>Open</button>;

function handleSubmit(values: OrderValues) {
  validate(values);
  mutate(values);
}
```

## Required states

- A component that loads async data without suspending MUST handle three states explicitly: loading, empty, and error. Empty is distinct from loading.
- A component that suspends (`useSuspenseQuery`, or an async Server Component on Stack A) MAY leave loading to the nearest `<Suspense>` and errors to the nearest error boundary. It MUST still render the empty state itself.

```tsx
// ✅ Three states, empty separated from loading
function OrderList() {
  const { data, isPending, isError, refetch } = useOrders();
  if (isPending) return <Skeleton />;
  if (isError) return <ErrorState onRetry={refetch} />;
  if (data.length === 0) return <EmptyState />;
  return (
    <ul>
      {data.map((o) => (
        <OrderRow key={o.id} order={o} />
      ))}
    </ul>
  );
}
```

```tsx
// ✅ Suspense owns loading and the boundary owns errors; the component still owns empty
function OrderList() {
  const { data } = useSuspenseQuery(orderListQuery());
  if (data.length === 0) return <EmptyState />;
  return (
    <ul>
      {data.map((o) => (
        <OrderRow key={o.id} order={o} />
      ))}
    </ul>
  );
}
```

```tsx
// ❌ Empty collapsed into loading: a real empty result shows a spinner forever
function OrderList() {
  const { data } = useOrders();
  if (!data?.length) return <Skeleton />;
  return <ul>{/* ... */}</ul>;
}
```

## Error boundary placement

Place boundaries where a failure should be contained, not on every component.

- MUST NOT wrap every component in its own error boundary.
- Independently-failing widgets (a chart, a third-party embed) SHOULD get their own boundary so one failure does not take down the route.

### Stack A

- Segment-level failures SHOULD be left to the route segment's `error.tsx` (see [`../architecture/nextjs.md`](../architecture/nextjs.md)). Component-level boundaries are for independently-failing widgets only.

### Stack B

- `__root.tsx` MUST provide a root error boundary. Component-level boundaries are for independently-failing widgets only.

### Stack C

- The root `src/app/_layout.tsx` MUST export `ErrorBoundary`. A route MAY export its own `ErrorBoundary` to contain a failure.

```tsx
// ✅ src/app/_layout.tsx: the root layout exports the error boundary
export { ErrorBoundary } from "expo-router";

export default function RootLayout() {
  return <Stack />;
}
```

```tsx
// ✅ Contain one risky widget; the rest of the route survives its failure
<Dashboard>
  <Stats />
  <ErrorBoundary fallback={<WidgetError />}>
    <ThirdPartyChart />
  </ErrorBoundary>
</Dashboard>
```
