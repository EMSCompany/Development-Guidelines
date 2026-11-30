> Auto-generated rules digest; example blocks are stripped. When a rule is ambiguous or you need to see the correct/incorrect pattern, read the full file: ../../references/architecture/expo-react-native.md

> Contents: Required folder layout · Expo Router · Route protection · TanStack Query · Platform-specific code · Env var conventions · Native projects and app config · Dependencies and SDK upgrades · Forbidden patterns · Sample folder structure

# Architecture: Expo + React Native (Stack C)

Rules for the React Native + Expo + TypeScript mobile application. Stack A has its own file at [`nextjs.md`](./nextjs.md), Stack B at [`vite-react.md`](./vite-react.md). Read [`../conventions.md`](../conventions.md) first.

This stack targets iOS and Android via Expo (with Expo Router). Server state is owned by TanStack Query. Web output via `react-native-web` MAY exist as a dev convenience but is not a production target; if a project needs production web, that is a change to these standards, not a per-PR exception.

## Required folder layout

The view layer is organized by feature. The data layer is organized by domain. Routes are file-based and owned by Expo Router. A full tree is at the end of this file.

- App code MUST live under `src/`. Expo Router reads routes from `src/app/`.
- `src/app/` is routes-only: every file in it becomes a route. Route files MUST stay thin: param reading, layout config, and composition only. Logic lives in `features/` or `domains/`.
- A feature MUST NOT import another feature's internals. Cross-feature sharing goes through `shared/` or the relevant domain.
- Path alias `@` MUST resolve to `src/` and MUST be declared in `tsconfig.json`.

## Expo Router

- Routing MUST be file-based via files in `src/app/`. MUST NOT register screens by hand with bare React Navigation navigators; layouts (`_layout.tsx`) own Stack/Tabs configuration.
- Typed routes MUST be enabled (`experiments.typedRoutes: true` in app config).
- Navigation MUST use the typed `Link` / `router` APIs. MUST NOT build route strings by hand.
- Route params arrive as strings. Dynamic-route params and search params MUST be validated with a Zod schema before use. MUST NOT pass a raw `useLocalSearchParams()` value into a domain call.
- Route groups `(group)` are for sharing or splitting layouts only. A route group MUST NOT change the public path.
- Every navigator level that can miss MUST be covered by a `+not-found.tsx`; the root layout MUST provide an error boundary.

## Route protection

- Authenticated route groups MUST be gated with Expo Router's `Stack.Protected` (or `Tabs.Protected`), with the `guard` derived from session state.
- Route protection is UX only. The backend MUST still authorize every request.

## TanStack Query

TanStack Query owns all server state. There is no route loader in this stack, so queries are the single entry point for remote data.

- One `QueryClient` MUST be created in `shared/lib/query-client.ts` and provided once in the root layout. MUST NOT create per-screen clients.
- `onlineManager` MUST be wired to NetInfo and `focusManager` to `AppState` so refetch-on-reconnect and refetch-on-focus work on native. Without this wiring those defaults silently do nothing.
- Query definitions MUST be `queryOptions` factories in the owning domain's `queries.ts`. Components consume them with `useQuery` / `useSuspenseQuery`. MUST NOT inline ad-hoc query keys in components.
- Mutations live in the owning domain's `mutations.ts` and MUST invalidate or update the affected queries on success.
- Screen-critical data SHOULD be read with `useSuspenseQuery` inside a `<Suspense>` + error boundary; secondary or paginated data MAY use `useQuery`.
- MUST NOT fetch server data with bare `fetch` + `useState` + `useEffect` in a component. All remote reads go through the query cache.

## Platform-specific code

- Small differences MUST use `Platform.select` / `Platform.OS` inline. Larger differences MUST split into platform files (`chart.tsx` + `chart.ios.tsx` / `chart.android.tsx`), imported extension-free.
- Platform variants of a component MUST share an identical props contract.
- A default file (no platform extension) MUST exist for every split component.

## Env var conventions

- Only variables prefixed `EXPO_PUBLIC_` are inlined into client code. MUST NOT expect a non-`EXPO_PUBLIC_` variable to exist at runtime.
- MUST NOT put secrets in any `EXPO_PUBLIC_` variable. Everything with the prefix ships in the app binary and is extractable (see [`../security.md`](../security.md)). Secrets belong on the backend.
- Env MUST be read through one validated module, parsed with Zod at startup. MUST NOT scatter raw `process.env` reads.
- References MUST be static (`process.env.EXPO_PUBLIC_X`). The bundler inlines them at build time, so dynamic access returns `undefined`.

## Native projects and app config

This stack uses Continuous Native Generation: the `android/` and `ios/` directories are build artifacts.

- `android/` and `ios/` MUST NOT be committed and MUST NOT be edited by hand. Regenerate with `npx expo prebuild`.
- Native configuration (name, scheme, icons, permissions, plugins) MUST live in `app.json` / `app.config.ts`. Native customization beyond that MUST go through config plugins.
- Native modules MUST come from the Expo SDK or config-plugin-compatible libraries. Adding a library that requires manually editing native projects is a change to these standards, not a per-PR exception.
- MUST NOT add a library that supports only the Legacy Architecture. The New Architecture is mandatory from SDK 55.

## Dependencies and SDK upgrades

- Native dependencies (libraries with native code) MUST be installed with `npx expo install`, which picks the version matching the SDK.
- SDK upgrades MUST run `npx expo install --fix` to realign every SDK-pinned dependency.
- CI MUST run `npx expo-doctor`.
- Development MUST use a development build (`expo-dev-client`), not Expo Go.

## Forbidden patterns

- MUST NOT commit or hand-edit `android/` / `ios/`.
- MUST NOT register screens with bare React Navigation alongside Expo Router.
- MUST NOT read route params without Zod validation.
- MUST NOT fetch server data outside TanStack Query.
- MUST NOT expose secrets through `EXPO_PUBLIC_` variables.
- MUST NOT store tokens in `AsyncStorage`; use `expo-secure-store` (see [`../security.md`](../security.md)).

## Sample folder structure

View layer by feature, data layer by domain, routes owned by Expo Router.

```
src/
  app/                       # Expo Router routes ONLY (thin)
    _layout.tsx              # root: QueryClientProvider, theme, error boundary, Stack.Protected groups
    +not-found.tsx
    (auth)/                  # unauthenticated group, own layout; guard: signed out
      _layout.tsx
      sign-in.tsx
    (tabs)/                  # authed tab shell; guard: signed in
      _layout.tsx            # Tabs config
      index.tsx              # home tab
      orders/
        index.tsx            # /orders
        [id].tsx             # /orders/:id, Zod-validated params

  features/                  # VIEW layer, grouped by feature
    orders/
      order-detail.tsx       # screen body rendered by app/(tabs)/orders/[id].tsx
      order-list.tsx
      use-order-filters.ts   # local UI state/hooks

  domains/                   # DATA layer, grouped by domain
    order/
      api.ts                 # raw fetch calls against the API
      queries.ts             # queryOptions factories (orderQuery)
      mutations.ts           # useMutation fns + invalidation
      schema.ts              # Zod schemas (incl. route params)
      types.ts               # types derived from schema

  shared/                    # cross-feature primitives only
    components/
      ui/                    # design-system primitives (RN components)
      layout/                # structural shells (headers, screen frames)
    lib/
      query-client.ts        # QueryClient + NetInfo/AppState manager wiring

  config/
    env.ts                   # Zod-validated EXPO_PUBLIC_* env

assets/                      # icons, splash, fonts
app.config.ts                # app config, typedRoutes, config plugins
eas.json                     # optional: EAS build profiles, only if the project uses EAS
                             # android/ and ios/ are generated — never committed
```
