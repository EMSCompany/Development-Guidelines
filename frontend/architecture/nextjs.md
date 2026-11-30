# Architecture: Next.js (Stack A)

Rules for the Next.js 16 App Router application. Stack B has its own file at [`vite-react.md`](./vite-react.md), Stack C at [`expo-react-native.md`](./expo-react-native.md). Read [`../conventions.md`](../conventions.md) first.

## Version floor

- The app MUST run Next.js 16.4.5 or later. Earlier releases are exposed to the November 2026 Cache Components shell-poisoning advisory.
- Every Next.js security release MUST be applied.

## Required folder layout

The view layer is organized by feature. The data layer is organized by domain. A full tree is at the end of this file.

- Route files (`page.tsx`, `layout.tsx`, `route.ts`) MUST stay thin. Logic lives in `features/` or `domains/`, not in route files.
- A feature MUST NOT import another feature's internals. Cross-feature sharing goes through `shared/` or the relevant domain.

```tsx
// ✅ Route file composes; logic is imported
// app/(app)/orders/page.tsx
import { OrderList } from "@/features/orders/order-list";
export default function OrdersPage() {
  return <OrderList />;
}
```

```tsx
// ❌ Data fetching and business logic inline in the route file
export default async function OrdersPage() {
  const res = await fetch("https://api.example.com/orders");
  const orders = await res.json();
  const open = orders.filter((o) => o.status !== "closed"); // belongs in domain
  return <ul>{/* ... */}</ul>;
}
```

## Route groups

- Use route groups `(group)` only to share or split a layout. MUST NOT use them for URL cosmetics.
- A route group MUST NOT change the public URL.

```
✅ app/(app)/orders        -> /orders, shares the authed shell
✅ app/(marketing)/pricing -> /pricing, marketing shell
❌ app/(v2)/orders         -> still /orders; "(v2)" is a fake segment
```

## Server vs Client components

- A component MUST be a Server Component unless it needs state, effects, browser APIs, or event handlers.
- The `'use client'` boundary MUST sit on the smallest interactive leaf. Data fetching and composition MUST stay in Server Components above it.
- MUST NOT add `'use client'` to a file only because a child needs it.
- MUST NOT put `'use client'` in `layout.tsx`.

```tsx
// ✅ Page stays server; only the interactive leaf is client
// app/(app)/orders/page.tsx  (Server Component)
import { getOrders } from "@/domains/order/queries";
import { RefreshButton } from "@/features/orders/refresh-button";
export default async function OrdersPage() {
  const orders = await getOrders();
  return (
    <>
      <OrderTable orders={orders} />
      <RefreshButton />
    </>
  );
}
```

```tsx
// ✅ The interactive leaf: the directive is the first statement of its own file
// features/orders/refresh-button.tsx
"use client";
export function RefreshButton() {
  return <button onClick={() => location.reload()}>Refresh</button>;
}
```

```tsx
// ❌ Whole page marked client to satisfy one button
"use client";
export default function OrdersPage() {
  /* fetching, composition, and interactivity all client-side */
}
```

## Server Actions

- Use Server Actions for mutations (create, update, delete). MUST NOT use them for reads a Server Component or Route Handler can do.
- MUST validate every input with Zod at the top of the action (see [`../security.md`](../security.md)).
- MUST authorize inside the action. Never trust the client to gate it.
- The authorization check MUST confirm that the caller owns the target resource or is permitted to act on it, not only that they are signed in. A valid session plus a well-formed id is not permission.
- Authorization MUST NOT rely on Proxy (`proxy.ts`). A Proxy check is optimistic; the action is a separate entry point and checks on its own.
- An action MUST reach data only through the data access layer: a module that starts with `import "server-only"`, such as `domains/order/dal.ts`.
- An action MUST NOT query a database or backend API inline.
- What an action returns MUST be a minimal result shaped for the UI. MUST NOT return a raw database record; return values are serialized to the client.
- A self-hosted app running on more than one instance MUST build with one stable `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` shared by every instance. Next.js embeds the key at `next build`; with a key per instance, an action encrypted by one instance fails on another. The key is a base64-encoded 16-, 24- or 32-byte AES key (for example from `openssl rand -base64 32`) and is a secret.
- When the acting user needs to see their own change (read-your-own-writes), the action MUST call `updateTag(tag)` after the mutation.
- For changes other users can see later (eventual consistency), the action SHOULD call the two-argument `revalidateTag(tag, 'max')`.
- An action MAY call `revalidatePath(path)` or `refresh()` for data no cache tag covers.
- An action that redirects MUST update or revalidate before calling `redirect()`. `redirect()` throws, so code after it never runs.
- A Route Handler (such as a webhook) that needs data expired immediately MUST call `revalidateTag(tag, { expire: 0 })`. `updateTag` works only in Server Actions.

```tsx
// ✅ Validate, check ownership, mutate through the data access layer, updateTag, return a minimal result
// domains/order/mutations.ts
"use server";
import { updateTag } from "next/cache";
import { updateOrderSchema } from "@/domains/order/schema";
import { requireUser } from "@/domains/auth/server";
import { orders } from "@/domains/order/dal";

export async function updateOrder(input: unknown) {
  const data = updateOrderSchema.parse(input);
  const user = await requireUser();
  const order = await orders.findOwnedBy(user.id, data.id);
  if (!order) throw new ForbiddenError();
  await orders.update(order.id, data);
  updateTag("orders");
  return { ok: true };
}
```

```tsx
// ❌ Signed in is not ownership: any user can update any order by id, inline query, raw row returned
"use server";
export async function updateOrder(input: unknown) {
  const data = updateOrderSchema.parse(input);
  await requireUser();
  return db.order.update({ where: { id: data.id }, data });
}
```

```tsx
// ❌ No validation, no authz, deprecated single-arg revalidate
"use server";
export async function updateOrder(input: any) {
  await orders.update(input.id, input);
  revalidateTag("orders"); // single-arg form is deprecated in Next.js 16
}
```

## Caching defaults

This app runs `cacheComponents: true` with `partialPrefetching: true`. Nothing is cached unless explicitly marked.

- `next.config.ts` MUST set `cacheComponents: true`.
- `next.config.ts` MUST also set `partialPrefetching: true`. The November 2026 shell-poisoning advisory hit self-hosted apps that left it unset.
- Cache data with `'use cache'` plus an explicit `cacheLife` profile. MUST NOT rely on implicit defaults.
- MUST tag cached data with `cacheTag` so mutations can target it.
- Wrap per-request or per-user work in `<Suspense>`. MUST NOT cache it.
- MUST NOT use `'use cache: private'`. It caches per-user data, which the rule above bans.
- A layout that reads runtime data (`cookies()`, `headers()`, uncached fetches) MUST wrap that part in its own `<Suspense>`. The segment's `loading.tsx` does not cover the layout above it.
- MUST NOT export the route segment options `dynamic`, `dynamicParams`, `revalidate`, `fetchCache`, or `runtime`. Under `cacheComponents` they error or are unsupported; use `'use cache'` and `<Suspense>` instead.
- A page or layout MAY export `ensureStatic`, `prefetch`, or `maxDuration`.

```ts
// next.config.ts: Cache Components with Partial Prefetching set explicitly
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
```

```tsx
// ✅ Explicit cache scope, lifetime, and tag
import { cacheLife, cacheTag } from "next/cache";

async function getProducts() {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return fetch("https://api.example.com/products").then((r) => r.json());
}
```

```tsx
// ❌ Hot-path fetch with no directive and no tag; nothing is cached, no way to revalidate
async function getProducts() {
  return fetch("https://api.example.com/products").then((r) => r.json());
}
```

## Required boundaries

- Every route segment that fetches data MUST provide `loading.tsx` and `error.tsx`.
- Every dynamic segment that can 404 MUST provide `not-found.tsx` and call `notFound()` on missing data.
- `error.tsx` MUST be a Client Component.
- `error.tsx` and `global-error.tsx` MUST offer recovery through the `retry` prop. `reset` SHOULD NOT be used: it re-renders without re-fetching, so the same error usually returns.
- The root `app/` MUST have `error.tsx`, `global-error.tsx`, and `not-found.tsx`. The root `error.tsx` does not catch errors thrown by the root layout; `global-error.tsx` does.
- `global-error.tsx` MUST be a Client Component and MUST render its own `<html>` and `<body>`, because it replaces the root layout.

## Proxy (`proxy.ts`)

- Request interception MUST live in `proxy.ts` with an exported `proxy` function.
- Proxy MAY: redirect, rewrite, mutate headers, gate auth coarsely, route locales. MUST NOT contain business logic, data mutations, or work belonging in a Server Action or Route Handler.
- MUST NOT rely on `fetch` caching inside proxy. Fetches there are always uncached.
- MUST NOT depend on shared modules or globals; proxy may be deployed separately at the network boundary.

## Params and request APIs

- `params` (pages, layouts, route handlers, `generateMetadata`) and `searchParams` (pages) are Promises. They MUST be awaited.
- Page and layout props SHOULD be typed with the generated `PageProps<'/route'>` / `LayoutProps<'/route'>` helpers.
- `cookies()` and `headers()` MUST be awaited.

## Metadata

- Every `page.tsx` MUST export `metadata` or `generateMetadata` with at least `title` and `description`.
- Dynamic pages MUST use `generateMetadata` driven by the fetched entity, not hardcoded strings.
- The root layout MUST set `metadataBase`, a title template, and Open Graph defaults.
- A `title.template` MUST be paired with `title.default`. The template applies only to child segments.

```tsx
// ✅ Dynamic metadata from the entity; params is awaited
export async function generateMetadata({
  params,
}: PageProps<"/orders/[id]">): Promise<Metadata> {
  const { id } = await params;
  const order = await getOrder(id);
  return { title: `Order ${order.reference}`, description: order.summary };
}
```

```tsx
// ❌ Synchronous params access: params is a Promise in Next.js 16
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const order = await getOrder(params.id);
  return { title: `Order ${order.reference}`, description: order.summary };
}
```

## Forbidden patterns

- MUST NOT fetch in a Client Component what a Server Component can fetch.
- MUST NOT export `dynamic`, `dynamicParams`, `revalidate`, `fetchCache`, or `runtime` segment config (see Caching defaults).
- MUST NOT call `next/dynamic` with `ssr: false` in a Server Component. It works only in Client Components.
- MUST NOT read secrets in client code or expose non-`NEXT_PUBLIC_` env to the client (see [`../security.md`](../security.md)).
- MUST NOT swallow errors to hide them from the nearest `error.tsx`.

## Cross-cutting concerns

- **Logging.** Server logs MUST go through the shared logger. MUST NOT log PII, tokens, or full request/response payloads.
- **Errors.** Expected failures return typed results. Unexpected failures throw to the nearest `error.tsx`. MUST NOT catch-and-ignore.
- **Env.** All env MUST be read through two Zod-validated modules: `config/env.server.ts` for server variables and `config/env.client.ts` for `NEXT_PUBLIC_` variables. MUST NOT scatter raw `process.env` reads.
- **Server env.** `config/env.server.ts` MUST start with `import "server-only"`, so importing it from a Client Component fails the build.
- **Client env.** `config/env.client.ts` MUST reference each variable statically (`process.env.NEXT_PUBLIC_X`). Next.js inlines only static references; `schema.parse(process.env)` sees no variables in a client bundle.
- **Config env.** `next.config.ts` MAY read `process.env` directly. It runs at build time, outside the app module graph, and cannot import the `server-only` module.

```ts
// ✅ Server env: guarded by server-only, validated once
// config/env.server.ts
import "server-only";
import { z } from "zod";
const schema = z.object({
  DATABASE_URL: z.url(),
});
export const serverEnv = schema.parse(process.env);
```

```ts
// ✅ Client env: static references so Next.js can inline them
// config/env.client.ts
import { z } from "zod";
const schema = z.object({
  NEXT_PUBLIC_API_URL: z.url(),
});
export const clientEnv = schema.parse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});
```

```ts
// ❌ One module for both: no server-only guard, and process.env is not inlined in the client bundle
// config/env.ts
export const env = schema.parse(process.env);
```

```ts
// ❌ Raw, unvalidated, scattered
const db = connect(process.env.DATABASE_URL!); // non-null assertion hides a missing var
```

## Sample folder structure

View layer by feature, data layer by domain.

```
app/
  layout.tsx                 # root: metadataBase, title template, OG defaults
  error.tsx                  # root-segment error boundary (client)
  global-error.tsx           # catches root layout errors; own <html>/<body> (client)
  not-found.tsx              # global 404
  (app)/                     # authed shell
    layout.tsx
    orders/
      page.tsx               # thin: composes features
      loading.tsx
      error.tsx
      [id]/
        page.tsx
        not-found.tsx
  (marketing)/               # marketing shell
    pricing/page.tsx

features/                    # VIEW layer, grouped by feature
  orders/
    order-list.tsx
    order-table.tsx
    refresh-button.tsx       # 'use client' leaf
    use-order-filters.ts     # local UI state/hooks

domains/                     # DATA layer, grouped by domain
  order/
    dal.ts                   # server-only data access layer: DB and backend calls
    queries.ts               # 'use cache' reads, cacheTag
    mutations.ts             # server actions: validate, check ownership, call dal.ts
    schema.ts                # Zod schemas
    types.ts                 # types derived from schema
  auth/
    server.ts                # requireUser, session helpers

shared/                      # cross-feature primitives only
  components/
    ui/                      # registry components
    layout/                  # structural shells (headers, sidebars, page frames)
  lib/

config/
  env.server.ts              # server-only, Zod-validated server env
  env.client.ts              # Zod-validated NEXT_PUBLIC_ env, static references

proxy.ts                     # network boundary (Node runtime)
next.config.ts               # cacheComponents, partialPrefetching, experimental.sri, CSP headers()
```
