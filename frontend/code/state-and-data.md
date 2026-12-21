# State and data

Applies to all three stacks. Read [`../conventions.md`](../conventions.md) first. Where files live (`domains/<domain>/queries.ts`, `mutations.ts`, `schema.ts`) is defined in the architecture file for your stack. Stack A server-side fetching and caching (`'use cache'`, Server Actions) is governed by [`../architecture/nextjs.md`](../architecture/nextjs.md).

## Where state lives

Pick the first home that fits. Every piece of state has exactly one owner.

1. **Server state**: data the backend owns. On Stack A, Server Components with `'use cache'`. On Stacks B and C, and for client-fetched data on Stack A, TanStack Query.
2. **URL state**: anything a user could bookmark or share (filters, tabs, pagination, the selected id). It lives in the router's validated search or route params.
3. **Form state**: the form library (see [`forms.md`](./forms.md)).
4. **Local UI state**: `useState` / `useReducer` in the component that owns it.
5. **Shared client state**: UI state read by distant components. It lives in a client store (see [Client state](#client-state)).

- Server data MUST NOT be copied into a client store or `useState`. Read it from the query cache wherever it is needed.
- URL-representable state MUST live in the URL, validated with Zod (see the architecture file for your stack).
- The same piece of state MUST NOT have two owners, such as a filter kept both in the URL and in a store.

```tsx
// ✅ Server data stays in the query cache; the filter lives in the URL
const { status } = Route.useSearch();
const { data: orders } = useSuspenseQuery(orderListQuery({ status }));
```

```tsx
// ❌ Server data copied into a store: two owners, and the copy goes stale
const { data } = useQuery(orderListQuery(filters));
useEffect(() => {
  if (data) useOrderStore.setState({ orders: data });
}, [data]);
```

## Server state (TanStack Query)

On Stack A, TanStack Query is used only for data that must be fetched in the browser (polling, infinite scroll, client-driven search). Everything else is read in Server Components.

- TanStack Query MUST be v5.
- An app MUST create one `QueryClient` and provide it once at the root. A server-rendered Stack B app (TanStack Start) creates one per request on the server, in `getRouter()`, and `setupRouterSsrQueryIntegration` provides it (see [`../architecture/vite-react.md`](../architecture/vite-react.md)).
- `staleTime` MUST be set once as an app-wide default on the `QueryClient`. A query MAY override it with a stated reason.
- Stack B route loaders set `staleTime: "static"` at the loader call site only (see [`../architecture/vite-react.md`](../architecture/vite-react.md)). It MUST NOT appear in a shared `queryOptions` factory.
- Every query MUST be defined as a `queryOptions` factory in the owning domain's `queries.ts`. Components MUST NOT build `queryKey` / `queryFn` inline.
- Query keys MUST come from one key factory per domain (`orderKeys`), and every key MUST start with the domain name.
- Invalidation and cache writes MUST reference keys through the factory. MUST NOT retype key arrays.
- `queryFn` MUST pass the `signal` it receives to the request, so superseded and unmounted queries cancel.
- Responses MUST be parsed with the domain's Zod schema in the domain's API layer (see [`../security.md`](../security.md)).
- Side effects MUST NOT be attached to queries; v5 removed `onSuccess`, `onError`, and `onSettled` from queries. React to data in the component, or put the effect in a mutation callback.
- Mutations MUST live in the owning domain's `mutations.ts`.
- A mutation MUST update the cache on success. Use `setQueryData` when the response contains the new state; otherwise call `invalidateQueries` on the affected keys.
- Errors that should reach an error boundary MUST use `throwOnError`.
- Cache retention MUST use `gcTime`.

```ts
// ✅ One key factory per domain; queries and cache updates share it
// domains/order/queries.ts
export const orderKeys = {
  all: ["order"] as const,
  lists: () => [...orderKeys.all, "list"] as const,
  list: (filters: OrderFilters) => [...orderKeys.lists(), filters] as const,
  detail: (id: string) => [...orderKeys.all, "detail", id] as const,
};

export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: orderKeys.detail(id),
    queryFn: ({ signal }) => getOrder(id, { signal }),
  });

// domains/order/mutations.ts
export function useUpdateOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateOrder,
    onSuccess: (order) => {
      queryClient.setQueryData(orderKeys.detail(order.id), order);
      return queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    },
  });
}
```

```ts
// ❌ Keys retyped at each call site: one typo and invalidation silently misses
useQuery({ queryKey: ["orders", id], queryFn: () => getOrder(id) });
queryClient.invalidateQueries({ queryKey: ["order"] });
```

## Client state

Shared client state is rare. Most state is server, URL, form, or local state.

- A project SHOULD use one client-store library, Zustand or Jotai, not both. Zustand is the default for app-level stores. Jotai fits fine-grained, derived state.
- React Context MAY hold low-frequency state scoped to a subtree, such as a sheet's open state or a multi-step wizard draft.
- MUST NOT put frequently changing values in Context, because every consumer re-renders.
- A module-level store read with `useSyncExternalStore` MAY back a small cross-tree singleton when a store library would be overkill.
- Persisted client state MUST go through one typed storage module (see [`../security.md`](../security.md)).

### Zustand

- Zustand MUST be v5, with `create` imported by name.
- Components SHOULD read store state through selectors, not the whole store. Whole-store reads follow the exception process (see [`../conventions.md`](../conventions.md)).
- A selector that returns a new object or array MUST be wrapped in `useShallow` (`zustand/react/shallow`).
- MUST NOT pass an equality function to `create`; v5 does not support it.
- Middleware (`persist`, `devtools`) MUST be applied once, to the combined store, never inside a slice.
- Code MUST NOT assume that `persist` writes the initial state to storage; v5 no longer does.

```ts
// ✅ Atomic selector, and useShallow for an object
const itemCount = useCartStore((s) => s.items.length);
const { add, remove } = useCartStore(useShallow((s) => ({ add: s.add, remove: s.remove })));
```

```ts
// ❌ Whole-store read: re-renders on every change to any slice
const cart = useCartStore();
```

### Jotai

- Jotai MUST be v3.
- `atomFamily` MUST be imported from the `jotai-family` package.
- MUST NOT use `loadable`; use `unwrap`.
- MUST NOT import from Jotai's internal file paths.

## Shared types

- Domain types MUST be derived from the domain's Zod schemas in `domains/<domain>/schema.ts` (`z.infer`, or `z.input` / `z.output` when they differ). MUST NOT hand-write a parallel interface for API data.
- Features MUST import shared domain types from the domain. MUST NOT redeclare them.
