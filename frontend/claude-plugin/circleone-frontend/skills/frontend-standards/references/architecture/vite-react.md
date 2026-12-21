# Architecture: Vite + React (Stack B)

Rules for the Vite + React + TanStack Router application. Stack A has its own file at [`nextjs.md`](./nextjs.md), Stack C at [`expo-react-native.md`](./expo-react-native.md). Read [`../conventions.md`](../conventions.md) first.

This stack has two shapes. The default is a client-side SPA. A project that needs server rendering (pages that search engines index, a real status code per page) uses TanStack Start: the same router, with a server in front of it. [TanStack Start](#tanstack-start-server-rendered-apps) lists what changes. Which shape a project has is an architecture decision recorded in the project, not a per-PR choice.

## Required folder layout

The view layer is organized by feature. The data layer is organized by domain. Routes are file-based and owned by TanStack Router. A full tree for each shape is at the end of this file.

- Route files in `src/routes/` MUST stay thin: route config, loader wiring, and composition only. Logic lives in `features/` or `domains/`.
- `routeTree.gen.ts` is generated. MUST be committed and MUST NOT be edited by hand.
- A feature MUST NOT import another feature's internals. Cross-feature sharing goes through `shared/` or the relevant domain.

## TanStack Router

- Routing MUST be file-based via `createFileRoute`. MUST NOT hand-build route trees with `createRoute` chains.
- Route search params MUST be validated with `validateSearch` using a Zod schema. MUST NOT read raw `window.location.search`.
- The Zod 4 schema MUST be passed straight to `validateSearch`. MUST NOT add `@tanstack/zod-adapter`, which exists only for Zod 3.
- Navigation MUST use the typed `Link` / `useNavigate`. MUST NOT build route strings by hand.
- Navigation the user triggers (links, buttons) MUST use `<Link>`, which gives a real `href`, cmd/ctrl-click, and active state.
- `useNavigate` MUST be used only for side-effect navigation, for example after a mutation succeeds.
- Relative navigation (`to=".."`, `to="../categories"`) SHOULD pass `from`, so the path resolves from a known route and type-checks.

```tsx
// ✅ File-based route; the Zod 4 schema goes straight to validateSearch
// src/routes/orders.tsx
import { createFileRoute } from "@tanstack/react-router";
import { orderSearchSchema } from "@/domains/order/schema";

export const Route = createFileRoute("/orders")({
  validateSearch: orderSearchSchema,
  component: OrdersPage,
});
```

```tsx
// ❌ Untyped search access, hand-built link target
const status = new URLSearchParams(window.location.search).get("status");
navigate({ to: `/orders?status=${status}` });
```

## Router setup

TanStack Query owns the freshness of server data. The router coordinates loading and preloading and leaves the decision to fetch to the query cache.

- `createRouter` MUST set `defaultPreloadStaleTime: 0`. Settled preload data is then stale in the router at once, so TanStack Query alone decides whether to fetch.
- `createRouter` SHOULD set `defaultPreload: "intent"`, so hovering, focusing, or touching a `<Link>` preloads its route.
- `__root.tsx` MUST create the root route with `createRootRouteWithContext<{ queryClient: QueryClient }>()`, so every loader gets a typed `context.queryClient`. A named interface of the same shape is equivalent (see [Route boundaries](#route-boundaries)).
- `router.tsx` MUST declare the `Register` module augmentation, so `Link`, `useNavigate`, and the other top-level APIs are typed against this router.
- The example below is the SPA form. On TanStack Start, `router.tsx` exports `getRouter()` and has no module-level router or client (see [Entry files](#entry-files)).

```tsx
// ✅ src/router.tsx (SPA): Query owns freshness, intent preloading, typed context, router registered
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// main.tsx provides this same client through <QueryClientProvider>
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000 } },
});

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
```

## Loader vs component data fetching

Loaders are the entry point for route-critical data. They hydrate the TanStack Query cache so the component reads from one source.

- TanStack Query MUST be 5.102 or later.
- Route-critical data (data the route cannot render without) MUST be initiated in the route `loader` with `await context.queryClient.query({ ...xQuery(params.id), staleTime: "static" })`. The component reads it with `useSuspenseQuery`.
- A loader that depends on search params MUST receive them through `loaderDeps`, returning only the keys it uses. They become part of the loader's cache key; returning the whole `search` object reloads the route on every search change.
- MUST NOT use `ensureQueryData`, `prefetchQuery`, `fetchQuery`, or their infinite variants (`ensureInfiniteQueryData`, `prefetchInfiniteQuery`, `fetchInfiniteQuery`). They are deprecated; use `query()` / `infiniteQuery()`.
- `staleTime: "static"` MUST appear only at the loader call site. MUST NOT put it in a shared `queryOptions` factory, because there it disables `invalidateQueries` for every consumer.
- `query()` does not retry by default. A loader whose source can fail transiently SHOULD set `retry`.
- Secondary, interaction-driven, or paginated data MAY be fetched in-component with `useQuery`.
- MUST NOT fetch route-critical data only inside `useEffect`. That reintroduces waterfalls and loses preloading.

```tsx
// ✅ Loader primes the cache; component reads via Suspense query
// src/routes/orders.$id.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { orderQuery } from "@/domains/order/queries";

export const Route = createFileRoute("/orders/$id")({
  loader: async ({ context, params }) => {
    await context.queryClient.query({
      ...orderQuery(params.id),
      staleTime: "static",
    });
  },
  component: OrderPage,
});

function OrderPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(orderQuery(id));
  return <OrderDetail order={data} />;
}
```

```tsx
// ❌ Critical data fetched in an effect: waterfall, no preload, manual loading state
function OrderPage() {
  const { id } = Route.useParams();
  const [order, setOrder] = useState<Order | null>(null);
  useEffect(() => {
    getOrder(id).then(setOrder);
  }, [id]);
  if (!order) return <Spinner />;
}
```

## Route boundaries

Every route has a loading, an error, and a not-found path, as Stack A has with `loading.tsx`, `error.tsx`, and `not-found.tsx`. A route without its own `errorComponent` or `notFoundComponent` uses the nearest parent's; a route without a `pendingComponent` falls back to the router's `defaultPendingComponent`.

- `__root.tsx` MUST define `errorComponent` and `notFoundComponent`. Without them the router falls back to its bare defaults.
- A route that reads data with `useSuspenseQuery` MUST have an `errorComponent`, its own or inherited, that calls `useQueryErrorResetBoundary().reset()` on mount and retries with `router.invalidate()`. Without the reset, the failed query stays in its error state and the retry shows the same error.
- A route with route-critical data SHOULD render a skeleton through its `pendingComponent` or the router's `defaultPendingComponent`. The router shows it once a loader runs longer than `pendingMs` (1 second by default).

```tsx
// ✅ src/routes/__root.tsx: typed context, root error and not-found boundaries
import { useEffect } from "react";
import {
  useQueryErrorResetBoundary,
  type QueryClient,
} from "@tanstack/react-query";
import { createRootRouteWithContext, useRouter } from "@tanstack/react-router";

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  errorComponent: RootError,
  notFoundComponent: NotFoundPage,
});

function RootError() {
  const router = useRouter();
  const queryErrorResetBoundary = useQueryErrorResetBoundary();

  // Clear failed queries on mount, so the retried render fetches again
  useEffect(() => {
    queryErrorResetBoundary.reset();
  }, [queryErrorResetBoundary]);

  // invalidate() reruns the loaders and resets the router's error boundary
  return <ErrorState onRetry={() => router.invalidate()} />;
}
```

## Code splitting

- The router bundler plugin MUST set `autoCodeSplitting: true`. MUST NOT scatter manual `lazyRouteComponent` calls when auto-splitting covers the case. TanStack Start always splits route code and has no such option to set.
- MUST NOT split the route `loader` into its own chunk. The loader is a preload asset and belongs in the main bundle.
- Large, rarely-used, non-route components (heavy editors, charts) over the size threshold in [`../performance.md`](../performance.md) MUST be lazy-loaded with `React.lazy` + `<Suspense>`.

```ts
// ✅ Auto code-splitting on; loader stays unsplit (plugin default)
tanstackRouter({ autoCodeSplitting: true });
```

```ts
// ❌ Forcing the loader into its own chunk: double async cost on navigation
tanstackRouter({
  autoCodeSplitting: true,
  codeSplittingOptions: { defaultBehavior: [["loader"], ["component"]] },
});
```

## Env var conventions

- Only variables prefixed `VITE_` are exposed to client code. MUST NOT expect a non-`VITE_` variable to exist in the browser.
- MUST NOT put secrets in any `VITE_` variable. Everything prefixed `VITE_` ships in the bundle (see [`../security.md`](../security.md)).
- Env MUST be read through one validated module, parsed with Zod at startup. MUST NOT scatter raw `import.meta.env` reads. A TanStack Start app has a second module for the server's values (see [Config on the server](#config-on-the-server)).
- `envPrefix` MUST stay `VITE_`.
- `src/vite-env.d.ts` SHOULD enable `strictImportMetaEnv`, so reading an undeclared `import.meta.env` key fails type-checking.
- Values read with `loadEnv` in `vite.config.ts` MUST NOT reach client code (for example through `define`). They can include non-`VITE_` secrets.

```ts
// ✅ src/vite-env.d.ts: undeclared env keys are type errors
/// <reference types="vite/client" />
interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}
```

```ts
// ✅ One validated entry point
// src/config/env.ts
import { z } from "zod";
const schema = z.object({
  VITE_API_URL: z.url(),
  VITE_SENTRY_DSN: z.string().optional(),
});
export const env = schema.parse(import.meta.env);
```

```ts
// ❌ Secret in a client-exposed var, read raw and unvalidated
const key = import.meta.env.VITE_STRIPE_SECRET_KEY; // shipped to every browser
```

## Vite version baseline

Vite 8 bundles with Rolldown only and transforms with Oxc. Older Rollup and esbuild options are converted by a compatibility layer and are deprecated.

- The app MUST run Vite 8 or later on Node.js 20.19+ or 22.12+.
- `@vitejs/plugin-react` MUST be v6 or later.
- Bundler options MUST go in `build.rolldownOptions`. MUST NOT use the deprecated `build.rollupOptions`.
- Transform options MUST go in `oxc`. MUST NOT use the deprecated `esbuild` option.

## Vite config conventions

- The `tanstackRouter` plugin MUST be registered before `@vitejs/plugin-react`. Order is required for codegen. On TanStack Start the plugin is `tanstackStart()` (see [Vite config and generated files](#vite-config-and-generated-files)).
- Path alias `@` MUST resolve to `src/` and MUST be declared in `tsconfig.json` `paths`.
- `vite.config.ts` MUST resolve the alias either with `resolve.tsconfigPaths: true` or with an absolute `resolve.alias` path. MUST NOT declare a duplicate `resolve.alias` when `tsconfigPaths` is on.
- Build-affecting config (aliases, plugins, env handling) MUST live in `vite.config.ts`, not be duplicated per entry point.

```ts
// ✅ vite.config.ts: router plugin first, absolute alias path
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

export default defineConfig({
  plugins: [
    tanstackRouter({ autoCodeSplitting: true }),
    react(), // after the router plugin
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
});
```

```ts
// ❌ "/src" is not an absolute file system path, and the alias duplicates tsconfigPaths
export default defineConfig({
  resolve: { tsconfigPaths: true, alias: { "@": "/src" } },
});
```

## TanStack Start (server-rendered apps)

A Start app is the same stack with a server in front of it: the same router, loaders, features and domains. Every rule in this file applies unless this section replaces it. Start itself fixes only the entry files and `src/routes/`; the rest of the layout is the one above.

### Entry files

Start finds its entries by name in `src/`. Only `router.tsx` is required; Start has a built-in default for the other three.

- The entries MUST keep Start's default paths: `src/router.tsx`, `src/client.tsx`, `src/server.ts`, `src/start.ts`. MUST NOT move them with `srcDirectory` or the `entry` options.
- `router.tsx` MUST export `getRouter()`, and every call MUST return a new router with a new `QueryClient`. The server calls it once per request, so a router or client created at module scope is shared between visitors.
- `getRouter()` MUST connect the router and the client with `setupRouterSsrQueryIntegration` (`@tanstack/react-router-ssr-query`). Data a loader fetched on the server then reaches the browser's cache and is not fetched again. It also provides the `QueryClientProvider`, so the app adds no other.
- An app that renders per request passes its CSP nonce to the router here, as `ssr: { nonce }` (see [`../security.md`](../security.md), "Third-party scripts and CSP").
- `router.tsx` MAY omit the `Register` declaration that [Router setup](#router-setup) requires: under Start, the generated route tree declares it from the return type of `getRouter()`.
- `client.tsx`, `server.ts` and `start.ts` SHOULD exist only when they hold something of the project's own (code that runs before hydration, a custom request handler, global middleware). A file that only repeats Start's default is not added.
- A project's `start.ts` MUST export `startInstance`, created with `createStart`, and its `requestMiddleware` MUST include `createCsrfMiddleware` with the filter `ctx.handlerType === "serverFn"`. Start checks server function calls for CSRF by default, and drops that check as soon as a project has a `startInstance`. Without the filter the middleware checks every request, and a page opened from another site answers 403.
- `routes/__root.tsx` renders the whole document (`<html>`, `<HeadContent />`, `<Scripts />`), besides the root boundaries.

```tsx
// ✅ src/router.tsx (TanStack Start): a new router and QueryClient for every call
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000 } },
  });
  const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}
```

```tsx
// ❌ Module scope: on the server, every visitor shares this router and this cache
const queryClient = new QueryClient();
export const router = createRouter({ routeTree, context: { queryClient } });
```

```ts
// ✅ src/start.ts: global middleware, with the CSRF check limited to server functions
import { createCsrfMiddleware, createStart } from "@tanstack/react-start";

export const startInstance = createStart(() => ({
  requestMiddleware: [
    createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" }),
  ],
}));
```

### The server boundary

Code in a Start app runs on both sides unless it is marked. A route `loader` runs on the server for the first request and in the browser on later navigations.

- A module that both sides load (a route file, a component, a `.functions.ts` file, `router.tsx`, `start.ts`) MUST NOT read a secret or `process.env`, or use server-only code, outside the server-only places listed below.
- A module that only the server may load (database and session code, anything that reads a secret) MUST be named `<name>.server.ts`. Start's import protection fails the production build when a file in `src/` imports a `*.server.*` file and the import is still in the client bundle. The dev server only warns and puts a mock in its place. Files outside `src/`, a workspace package for example, are not checked as importers.
- MUST NOT turn off or loosen `importProtection`. MUST NOT rely on a folder name such as `server/` to keep code out of the browser: by default Start checks the `.server` and `.client` file names, not folders.
- A module that only the browser may load MAY be named `<name>.client.ts`. The server build then rejects its import.
- In a module that both sides load, server-only code MUST sit inside one of the server-only places: the `.handler()` of a server function, a route's `server.handlers`, the `.server()` of a middleware, `createServerOnlyFn`, or the `.server()` branch of `createIsomorphicFn`. The compiler removes these from the client bundle, with the imports only they use. A route `loader` is not one of them.
- `createServerOnlyFn` and `createIsomorphicFn` MUST wrap the call in the module that both sides load (`getRouter()` reading the server's config, for example). A `createServerOnlyFn` exported from a `.server.ts` file is still an import the client build rejects.
- What the server renders and what the browser renders first MUST match. UI that depends on something only the browser knows (storage, the screen size, the time zone) renders after hydration, inside `<ClientOnly fallback={…}>` from `@tanstack/react-router`.

```ts
// ✅ domains/order/order.server.ts: the file name keeps it out of the client bundle
import { db } from "@/shared/lib/db.server";

export function findOrder(id: string) {
  return db.order.findUnique({ where: { id } });
}
```

```tsx
// ❌ A loader runs in the browser too: the production build fails on this import
// src/routes/orders.$id.tsx
import { findOrder } from "@/domains/order/order.server";

export const Route = createFileRoute("/orders/$id")({
  loader: ({ params }) => findOrder(params.id),
});
```

`verbatimModuleSyntax` stays on, as [`../code/typescript.md`](../code/typescript.md) requires. Start's documentation advises turning it off, because an import that nothing uses any more could stay in the client bundle. Start's compiler removes the imports it leaves unused, and import protection fails the build if a `.server.ts` module still reaches the client.

### Server functions and server routes

A server function (`createServerFn`) is a call the app's own code makes to its server. A server route (`server.handlers` on a file route) is an HTTP endpoint with a URL that something else calls: a webhook, a health check, a feed, `sitemap.xml`.

- Server functions MUST be defined in the owning domain, in `domains/<domain>/<domain>.functions.ts`. MUST NOT define one in a route file or a component file.
- A `.functions.ts` file MUST hold only server function definitions. The server-only helpers their handlers call live next to it in `<domain>.server.ts`; schemas and types stay in `schema.ts` and `types.ts`.
- Client code MAY import a `.functions.ts` file: the compiler leaves only a network call in the client bundle. The import MUST be static, not `await import()`.
- A server function that takes input MUST validate it with `.validator()`: a Zod schema, or for `FormData` a function that reads the fields and parses them with Zod. A server route handler MUST parse its params, query and body with Zod (see [`../security.md`](../security.md)).
- A server function or server route that touches protected data MUST authorize inside its handler, or in a middleware declared on it. The check MUST confirm that the caller may act on the target resource, not only that they are signed in.
- A `beforeLoad` check on a route protects neither. A layout route's `server.middleware` covers the pages and server routes under it, not the server functions those pages call.
- The caller's identity MUST come from the session the server reads, never from `context` that a client middleware sent.
- A server route that changes data under cookie authentication MUST declare `createCsrfMiddleware()` in its `server.middleware`: the check in `start.ts` covers server functions only. A webhook, which carries no cookie, verifies its signature instead.
- A server function that changes data, or whose input is personal or sensitive, MUST use `method: "POST"`. A `GET` puts its input in the URL.
- A `GET` server function that returns protected data MUST answer with `Cache-Control: private, no-store`, set with `setResponseHeader` from `@tanstack/react-start/server` in a `.server.ts` module. Start sets no cache header on these responses.
- What a server function returns or throws is serialized to the browser. It MUST return only what the UI needs, not a raw database record, and MUST NOT throw a message that carries server internals.
- By default, a server function's production ID is a hash of its file path and variable name. Moving or renaming one breaks the call for pages that were open before the deploy.
- A server route MUST be a route file in `src/routes/` that sets `server.handlers`; one with no component is a `.ts` file. API endpoints SHOULD live under `routes/api/`. An endpoint whose URL is fixed by convention sits at that URL (`routes/healthz.ts`, `routes/sitemap[.]xml.ts`).
- Global middleware MUST be registered in `src/start.ts`. A middleware (`createMiddleware`) that serves one domain lives in that domain; one that serves several lives in `shared/lib/`.

```ts
// ✅ domains/order/order.functions.ts: validate, authorize, return a minimal result
import { notFound } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { requireUser } from "@/domains/auth/auth.server";
import { noStore } from "@/shared/lib/response.server";
import { orderIdSchema } from "./schema";
import { findOrder } from "./order.server";

export const getOrder = createServerFn({ method: "GET" })
  .validator(orderIdSchema)
  .handler(async ({ data }) => {
    const user = await requireUser();
    const order = await findOrder(data.id);
    if (!order || order.userId !== user.id) throw notFound();
    noStore();
    return { id: order.id, reference: order.reference, status: order.status };
  });
```

```ts
// ✅ shared/lib/response.server.ts: a response with protected data is never stored by a cache
import { setResponseHeader } from "@tanstack/react-start/server";

export function noStore() {
  setResponseHeader("Cache-Control", "private, no-store");
}
```

```ts
// ❌ Signed in is not ownership: any user reads any order by id, and gets the raw row
export const getOrder = createServerFn({ method: "GET" })
  .validator(orderIdSchema)
  .handler(async ({ data }) => {
    await requireUser();
    return findOrder(data.id);
  });
```

### Rendering mode

Every route renders on the server unless it says otherwise.

- A route that must not render on the server sets `ssr: false`. `ssr: "data-only"` runs its loader on the server and renders its component in the browser.
- Routes that share a mode SHOULD sit under one pathless layout route that sets it once, for example `routes/_app.tsx` with `ssr: false` for the screens behind sign-in. A child route can be stricter than its parent, never looser: Start ignores `ssr: true` under a parent with `ssr: false`.

### Pages, status codes and head

A page that renders on the server answers with a real status code and its own head. That is what a crawler reads.

- Every page that search engines may index MUST render its own `<title>` and meta description on the server, through `head`. A page built from data takes them from the loader's data. MUST NOT set them from an effect: a crawler that runs no JavaScript never sees them.
- An indexable page SHOULD also set its canonical URL in `head`.
- A loader MUST answer a missing record with `throw notFound()`, and a moved one with `throw redirect()` and `statusCode: 301`. The response then carries 404 or 301. MUST NOT render a "not found" message with status 200.
- A route with `ssr: false` runs its loader only in the browser, so its response is always 200. A page that has to answer 404 or 301 runs its loader on the server: `ssr` is `true` or `"data-only"` on it and on every route above it.
- A server-rendered page that search engines must not index MUST say so with an `X-Robots-Tag: noindex` header (the route's `headers`) or a `robots` meta tag in `head`. A `robots.txt` rule is not enough: it stops the crawl, so the crawler never reads the instruction.

```tsx
// ✅ src/routes/articles.$slug.tsx: 404 for a missing article, head from the loader's data
export const Route = createFileRoute("/articles/$slug")({
  loader: async ({ context, params }) => {
    const article = await context.queryClient.query({
      ...articleQuery(params.slug),
      staleTime: "static",
    });
    if (!article) throw notFound();
    return { title: article.title, summary: article.summary };
  },
  // No loader data on the 404 response: the parent's head stays in place.
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: loaderData.title },
          { name: "description", content: loaderData.summary },
        ]
      : [],
  }),
  component: ArticlePage,
});
```

### `src/routes/` holds route files only

The route generator treats a script file in `src/routes/` as a route, unless its name starts with `-`. It warns about a file that exports no `Route`, and writes a route template into an empty one.

- MUST NOT put tests, components, hooks or helpers in `src/routes/`. They live in `features/` or `domains/`, next to the code they belong to.
- MUST NOT use the generator's `-` ignore prefix or `routeFileIgnorePattern` to keep such files there.

### Config on the server

- `config/env.ts` stays the one reader of `import.meta.env`. Its `VITE_` values are fixed when the bundle is built.
- The server's values MUST be read from `process.env` by one module, `config/env.server.ts`, and parsed with Zod. MUST NOT read `process.env` anywhere else in `src/`.
- `router.tsx` and `start.ts` reach that module only from a server-only place (see [The server boundary](#the-server-boundary)).
- The server's config SHOULD be parsed once, when the server starts (a call from `src/server.ts`), so a wrong value stops the start instead of failing a request.
- When one build is promoted through the environments, a value that differs per environment MUST NOT be a `VITE_` variable. The server passes it to the page at runtime, from a loader or a server function.

```ts
// ✅ src/config/env.server.ts: the one reader of process.env, parsed once
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url(),
  SESSION_SECRET: z.string().min(32),
});

let parsed: z.infer<typeof schema> | undefined;

export function serverEnv() {
  parsed ??= schema.parse(process.env);
  return parsed;
}
```

```ts
// ✅ src/start.ts: both sides load this file, so the server's config is read inside the wrapper
import { createServerOnlyFn } from "@tanstack/react-start";
import { serverEnv } from "@/config/env.server";

const sessionSecret = createServerOnlyFn(() => serverEnv().SESSION_SECRET);
```

```ts
// ❌ The wrapper is in the .server.ts file: start.ts now imports that file, and the build fails
// src/config/env.server.ts
export const serverEnv = createServerOnlyFn(() => schema.parse(process.env));
```

### Vite config and generated files

- `tanstackStart()` MUST be registered before `@vitejs/plugin-react`; Start throws on the wrong order, in dev and in build. MUST NOT also register `tanstackRouter()`: Start includes the route generator and code splitting, and takes their options under `router`.
- `.tanstack/` and the build output (`dist/` by default) MUST be git-ignored. `routeTree.gen.ts` SHOULD be excluded from lint and format, as its own header asks.

```ts
// ✅ vite.config.ts (TanStack Start): Start first, no separate router plugin
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";

export default defineConfig({
  plugins: [tanstackStart(), react()],
  resolve: { tsconfigPaths: true },
});
```

## Forbidden patterns

- MUST NOT edit `routeTree.gen.ts` by hand.
- MUST NOT use a second routing library (React Router, wouter) alongside TanStack Router.
- MUST NOT read or mutate URL state outside the router's typed APIs.
- MUST NOT fetch route-critical data in `useEffect` (use a loader).
- MUST NOT expose secrets through `VITE_` variables.
- MUST NOT create the router or the `QueryClient` at module scope in a TanStack Start app.
- MUST NOT use server-only code in a module the browser loads, outside the server-only places of [The server boundary](#the-server-boundary).

## Sample folder structure

View layer by feature, data layer by domain, routes owned by the router.

### SPA

```
src/
  main.tsx                   # app entry, router + QueryClient providers
  router.tsx                 # createRouter, context: { queryClient }, Register
  routeTree.gen.ts           # GENERATED, committed, never hand-edited

  routes/                    # file-based routes (thin)
    __root.tsx               # root layout, error + not-found boundaries
    index.tsx
    orders.tsx               # /orders, validateSearch
    orders.$id.tsx           # /orders/:id, loader -> queryClient.query

  features/                  # VIEW layer, grouped by feature
    orders/
      order-detail.tsx
      order-table.tsx
      use-order-filters.ts   # local UI state/hooks

  domains/                   # DATA layer, grouped by domain
    order/
      queries.ts             # queryOptions factories (orderQuery)
      mutations.ts           # mutation fns + invalidation
      schema.ts              # Zod schemas (incl. search params)
      types.ts               # types derived from schema

  shared/                    # cross-feature primitives only
    components/
      ui/                    # registry components
      layout/                # structural shells (headers, sidebars, page frames)
    lib/

  config/
    env.ts                   # Zod-validated import.meta.env
```

### TanStack Start

The SPA tree with the server's parts added. A file or folder marked "when needed" is created with the first thing that goes in it.

```
src/
  router.tsx                 # getRouter(): a new router + QueryClient per call
  routeTree.gen.ts           # GENERATED, committed, never hand-edited
  client.tsx                 # browser entry, when needed (Start has a default)
  server.ts                  # server entry, when needed (Start has a default)
  start.ts                   # global middleware, when needed (with the CSRF check)

  routes/                    # route files only (thin)
    __root.tsx               # the document, error + not-found boundaries
    index.tsx                # public page, rendered on the server
    articles.$slug.tsx       # public page: loader, head
    _app.tsx                 # pathless layout, ssr: false: the screens behind sign-in
    _app.orders.index.tsx    # /orders, rendered in the browser
    _app.orders.$id.tsx      # /orders/:id, rendered in the browser
    healthz.ts               # server route at a fixed URL
    api/
      webhooks.payment.ts    # server route: /api/webhooks/payment

  features/                  # VIEW layer, grouped by feature
    orders/
      order-detail.tsx
      order-table.tsx
      order-table.test.tsx   # tests sit next to the code, never in routes/
      use-order-filters.ts

  domains/                   # DATA layer, grouped by domain
    order/
      queries.ts             # queryOptions factories (orderQuery)
      mutations.ts           # mutation fns + invalidation
      schema.ts              # Zod schemas (incl. search params)
      types.ts               # types derived from schema
      order.functions.ts     # createServerFn definitions, when needed
      order.server.ts        # server-only helpers for them, when needed

  shared/                    # cross-feature primitives only
    components/
      ui/                    # registry components
      layout/                # structural shells (headers, sidebars, page frames)
    lib/

  config/
    env.ts                   # Zod-validated import.meta.env (build values)
    env.server.ts            # Zod-validated process.env, server only
```
