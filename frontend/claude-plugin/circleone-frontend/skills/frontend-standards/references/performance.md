# Performance

Applies to all three stacks. Read [`conventions.md`](./conventions.md) first. The budget numbers here are the contract; on Stacks A and B, CI enforces them (see CI gates). Where a number lives in CI config, the config and this file MUST agree.

Rules built on web metrics or browser and bundler features (Core Web Vitals, first-load KB, Lighthouse, image loading attributes, web font loading, dynamic `import()`, prefetching, `<script>`) bind Stacks A and B. Stack C replaces them with the rules under its `### Stack C` subheadings.

## Performance budget

- Core Web Vitals MUST hold at p75 on production field data: LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1.
- Each route's first-load client JS MUST stay ≤ 200 KB gzipped. Total initial transfer (JS + CSS + fonts + above-the-fold images) SHOULD stay ≤ 350 KB gzipped.
- A change that pushes a route past budget MUST NOT merge until it is back under budget, or the budget is raised by an accepted issue. A budget is not raised in a PR comment.
- Lab numbers (Lighthouse) gate merges; field numbers (RUM) are the ground truth the lab numbers stand in for. When they disagree, field wins and the lab threshold is wrong.

### Stack C

Core Web Vitals and first-load KB do not apply to a native app. The team sets the startup budget (N seconds) and names the reference Android device in an accepted issue.

- p75 cold-launch time-to-interactive on the reference Android device MUST stay within the startup budget.
- Production startup and frame metrics MUST come from the team's RUM tool. The app MUST mark the moment its first screen becomes interactive.
- Screens SHOULD hold 60 fps, with no sustained JS-thread frame drops.
- The production JS bundle size and, when over-the-air updates are used, the update download size MUST be tracked per release.

## Images

- Every image MUST reserve its space before load: explicit `width`/`height`, or `fill` inside a sized container. Layout MUST NOT shift when an image loads.
- The single above-the-fold hero image MUST load eagerly; every image below the fold MUST lazy-load.
- Source format SHOULD be AVIF or WebP. MUST NOT ship an unoptimized PNG or JPEG over ~100 KB.
- `alt` rules live in [`accessibility.md`](./accessibility.md).

### Stack A

- Raster images MUST use `next/image`. Raw `<img>` is allowed only for: an inline data URI, or an external host that cannot be configured in `next.config`.
- Each raw `<img>` MUST carry an `EXCEPTION(performance)` comment naming the carve-out it uses (see [`conventions.md`](./conventions.md)).
- MUST NOT use the `priority` prop; it is deprecated since Next.js 16.
- The hero image MUST set `preload` when it is the single known LCP image, or `loading="eager"` with `fetchPriority="high"` otherwise. It SHOULD NOT combine `preload` with `loading` or `fetchPriority`.
- Remote hosts MUST be allowed with `images.remotePatterns`, scoped by protocol, host, and path. MUST NOT use the deprecated `images.domains`.
- `images.qualities` MUST be set in `next.config.ts` and MUST list every `quality` value the app passes. A value outside the list is coerced to the closest allowed one.

```tsx
// ✅ Dimensions reserved, below-fold lazy by default
<Image src={user.avatar} alt="" width={40} height={40} />
```

```tsx
// ✅ The hero is the single known LCP image, so it is preloaded
<Image src={hero} alt="" preload />
```

```tsx
// ❌ Deprecated since Next.js 16
<Image src={hero} alt="" priority />
```

```ts
// ✅ Remote host scoped by pattern; qualities allowlisted (next.config.ts)
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [new URL("https://cdn.example.com/avatars/**")],
    qualities: [75],
  },
};
```

```tsx
// ✅ Carve-out named at the point of use
function SignaturePreview({ dataUri, label }: SignaturePreviewProps) {
  // EXCEPTION(performance): inline data URI carve-out; the signature is drawn on the client. PR #512.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={dataUri} alt={label} width={320} height={120} />;
}
```

```tsx
// ❌ Raw img, no dimensions, shifts layout on load
<img src={user.avatar} />
```

### Stack B

- Local images MUST be imported as assets, so Vite fingerprints their URLs for long-term caching. MUST NOT reference local images by string path from `public/` when an import works.
- Vite does not compress or resize images. Committed image sources MUST already be optimized, or a build-time image optimizer plugin MUST process them.
- Remote images MUST sit in a sized wrapper and MUST set `loading="lazy"` below the fold.

```tsx
// ✅ Imported asset, dimensions set
import avatar from "@/assets/avatar.png";
<img src={avatar} alt="" width={40} height={40} loading="lazy" />;
```

### Stack C

- Remote images MUST set explicit dimensions and MUST render through a caching image component. The component is a per-project choice.

## Fonts

- Fonts MUST be self-hosted, subset to the glyphs in use, and loaded with `font-display: swap`. MUST NOT load fonts from a third-party stylesheet at runtime (e.g. a Google Fonts `<link>`).
- The primary text font MUST be preloaded, and a fallback with adjusted metrics MUST be declared so swap does not shift layout.

### Stack A

- Fonts MUST be loaded through `next/font` (self-hosting, subsetting, and the fallback metric adjustment are handled for you).

```tsx
// ✅ next/font, self-hosted and swap by default
import { Inter } from "next/font/google";
const inter = Inter({ subsets: ["latin"] });
```

### Stack B

- Fonts MUST be self-hosted via the asset pipeline with `@font-face`, `font-display: swap`, and `size-adjust` / `ascent-override` fallback metrics to minimize CLS.

```css
/* ✅ Self-hosted with a metric-adjusted fallback */
@font-face {
  font-family: "Inter";
  src: url("/fonts/inter.woff2") format("woff2");
  font-display: swap;
}
@font-face {
  font-family: "Inter Fallback";
  src: local("Arial");
  size-adjust: 107%;
}
```

### Stack C

- Fonts MUST be embedded at build time with the `expo-font` config plugin. MUST NOT load fonts from the network at runtime.

## Code splitting and dynamic imports

- A component or library that is below the fold, behind interaction, or route-specific and exceeds ~30 KB gzipped MUST be dynamically imported.
- Heavy, rarely-used dependencies (rich-text editors, charting, date pickers, map libraries) MUST NOT sit in the initial bundle.
- Every dynamic import MUST render a loading state and MUST fail into an error boundary, not a blank area.
- Route-level splitting is governed by [`architecture/nextjs.md`](./architecture/nextjs.md) and [`architecture/vite-react.md`](./architecture/vite-react.md). This file governs component-level splitting.

```tsx
// ✅ Heavy editor loaded on demand with a loading state (Stack A)
const Editor = dynamic(
  () => import("@/features/editor/editor").then((m) => m.Editor),
  { loading: () => <EditorSkeleton /> },
);
```

```tsx
// ❌ Heavy editor in the initial bundle, shipped to every visitor
import { Editor } from "@/features/editor/editor";
```

### Stack C

- Stack C MUST NOT rely on code splitting. Native production builds load every route synchronously, so the dynamic-import rules above do not apply.
- A heavy dependency MUST still be justified by its cost to bundle size and startup time (see Bundle analysis).

## Imports and tree-shaking

- A barrel file (an `index.ts` that re-exports a whole directory) MUST NOT be created for component or utility folders. Barrels pull unrelated modules into the bundle and defeat tree-shaking.
- A large library that is not tree-shakeable (CommonJS-only, such as `lodash`) MUST be imported by subpath, not from the package root.
- An ESM library marked side-effect-free (such as `date-fns` v4) MAY be imported from the package root.
- `lodash-es` MAY replace `lodash`; its named root imports tree-shake.
- MUST NOT import a whole namespace (`import * as`) from a large library.

```tsx
// ✅ Subpath import for CommonJS lodash; root import for ESM date-fns
import debounce from "lodash/debounce";
import { format } from "date-fns";
```

```tsx
// ❌ Root import of CommonJS lodash ships the whole library; namespace import from a large library
import { debounce } from "lodash";
import * as dateFns from "date-fns";
```

## Bundle analysis

- A PR that adds or upgrades a runtime dependency MUST run the bundle analyzer and MUST state the first-load KB delta in the description.
- A new dependency MUST be justified against its gzipped cost. Prefer a smaller alternative or a native platform API when the delta is not warranted.
- MUST NOT add a dependency for something achievable in a few lines.
- Stack A uses `next analyze` (Next.js 16.1 and later, Turbopack); `@next/bundle-analyzer` only for builds run with `--webpack`. Stack B uses `rollup-plugin-visualizer`.

### Stack C

- A PR that adds or upgrades a runtime dependency MUST attach an Expo Atlas comparison of the production bundle (`EXPO_ATLAS=true pnpm exec expo export`) in place of the first-load KB delta.

## Prefetching

- Prefetch is the default for primary in-viewport navigation. MUST NOT prefetch low-value or auth-gated routes that waste bandwidth.

### Stack A

- Internal navigation MUST use `next/link`. Prefetch is on by default; set `prefetch={false}` for rarely-followed links.

### Stack B

- Internal navigation MUST use the router `<Link>`. Heavy routes SHOULD set `preload="intent"` so code and loader data fetch on hover or focus.

```tsx
// ✅ Heavy route preloads on intent (Stack B)
<Link to="/reports/$id" params={{ id }} preload="intent">
  Report
</Link>
```

## Streaming and Suspense (Stack A)

- Slow, non-critical data MUST be wrapped in a `<Suspense>` boundary with a skeleton so the shell streams immediately instead of blocking on the slowest fetch.
- Default to Server Components. A component MUST become a Client Component only for interactivity, browser APIs, or hooks (full rule in [`architecture/nextjs.md`](./architecture/nextjs.md)). Keeping the tree server-side is the primary lever on the client JS budget.
- MUST NOT add `"use client"` at a route or layout root to make something work. Push the boundary down to the smallest interactive leaf.

```tsx
// ✅ Shell streams; slow widget fills in behind a skeleton
<Suspense fallback={<RevenueSkeleton />}>
  <Revenue />
</Suspense>
```

```tsx
// ❌ "use client" at the page root pulls the whole tree client-side
"use client";
export default function DashboardPage() {
  /* ... */
}
```

## Memoization and React Compiler

React Compiler memoizes components and hooks automatically. It replaces most hand-written `memo`, `useMemo`, and `useCallback`.

- React Compiler MUST be enabled:
  - Stack A: `reactCompiler: true` in `next.config.ts`.
  - Stack B: `@vitejs/plugin-react`'s `reactCompilerPreset` with `@rolldown/plugin-babel`.
  - Stack C: `experiments.reactCompiler: true` in the app config.
- Experimental compiler options MUST NOT be enabled.
- New code MUST NOT add `React.memo`, `useMemo`, or `useCallback` for performance.
- `useMemo` / `useCallback` MAY be used as an escape hatch when exact control is needed, for example to keep an effect dependency stable. Each use MUST carry a comment saying why.
- Existing memoization MUST NOT be removed without tests that cover the component. Removing it can change what the compiler outputs.
- Code the compiler cannot optimize (reported by `eslint-plugin-react-hooks`, see [`tooling/lint-format.md`](./tooling/lint-format.md)) MUST be fixed to follow the Rules of React, not memoized by hand.
- This is the single memoization rule; [`code/components.md`](./code/components.md) links here.

```tsx
// ✅ No manual memoization: the compiler keeps the callback and the child stable
function OrderPicker({ orders }: OrderPickerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  return <ExpensiveList items={orders} onSelect={(id) => setSelectedId(id)} />;
}
```

```tsx
// ❌ Hand-written memoization in new code, duplicating the compiler's work
const onSelect = useCallback((id: string) => setSelectedId(id), []);
const label = useMemo(() => `${user.firstName} ${user.lastName}`, [user]);
```

```tsx
// ✅ Escape hatch with a stated reason
// Stable identity required: the subscription effect below must not re-run on every render.
const onMessage = useCallback((event: MessageEvent) => handleMessage(event), [handleMessage]);
```

## Input responsiveness (INP)

- A non-urgent state update driven by typing, dragging, or filtering SHOULD be wrapped in `useTransition` or `useDeferredValue` so input stays responsive.
- An expensive handler bound to a high-frequency event (search-as-you-type, scroll, resize) MUST be debounced or throttled.
- Work over ~50ms on the main thread MUST be broken up or moved off the critical path. MUST NOT run a synchronous heavy loop inside an event handler.

A transition can't control a text input. Keep the input's own state urgent and defer what it feeds: read it through `useDeferredValue`, or copy it into a second state variable updated inside `startTransition`.

```tsx
// ✅ The input updates on every keystroke; the slow list renders from a deferred copy
function OrderSearch({ orders }: OrderSearchProps) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  return (
    <>
      <SearchField value={query} onChange={setQuery} />
      <OrderList orders={orders} query={deferredQuery} />
    </>
  );
}
```

```tsx
// ❌ Every keystroke blocks on the full filter
const onChange = (value: string) => setResults(filterHugeList(value));
```

### Stack C

INP is a web metric. On native, responsiveness depends on keeping the JS thread free.

- Gesture-driven animation MUST run on the UI thread.
- Release builds MUST NOT contain `console.*` calls in app code paths.

## Third-party scripts

- Adding any third-party script (analytics, chat, A/B, tag manager) MUST go through an approval issue covering bundle and runtime cost, privacy, and how the script loads under the CSP (see [`security.md`](./security.md)).
- Approved scripts MUST load deferred or async and MUST NOT block first paint.
- A third-party script MUST NOT be injected via `dangerouslySetInnerHTML` (see [`security.md`](./security.md)).

### Stack A

- Third-party scripts MUST use `next/script` with an explicit non-blocking strategy (`afterInteractive` or `lazyOnload`).
- `beforeInteractive` MAY be used only for a script that has to run before hydration (for example, a consent manager). That use MUST carry an `EXCEPTION(performance)` comment.

```tsx
// ✅ Non-blocking, approved analytics
<Script src="https://cdn.example.com/a.js" strategy="lazyOnload" />
```

```tsx
// ❌ Render-blocking script in the document head
<script src="https://cdn.example.com/a.js" />
```

### Stack C

- A third-party native SDK (analytics, crash reporting, ads) MUST go through the same approval issue, covering app size, startup cost, and privacy.

## Rendering and data cost

- A list over ~100 rows SHOULD be virtualized. An unbounded list MUST NOT render without pagination or virtualization.
- Client-side request waterfalls MUST be avoided: colocate or parallelize fetches rather than chaining dependent requests in nested components.
- Server-state fetch cost (`staleTime`, `gcTime`, invalidation) is governed by [`code/state-and-data.md`](./code/state-and-data.md).

```tsx
// ✅ Parallel, independent requests
const [user, orders] = await Promise.all([getUser(id), getOrders(id)]);
```

```tsx
// ❌ Waterfall: orders waits on user for no reason
const user = await getUser(id);
const orders = await getOrders(id);
```

### Stack C

- A list that can grow past one screen MUST use a virtualized list component. MUST NOT `.map()` such a collection inside a `ScrollView`.

```tsx
// ✅ Virtualized: only the rows near the viewport are mounted (core FlatList shown)
<FlatList
  data={orders}
  keyExtractor={(order) => order.id}
  renderItem={({ item }) => <OrderRow order={item} />}
/>
```

```tsx
// ❌ Every row mounts at once, however long the list grows
<ScrollView>
  {orders.map((order) => (
    <OrderRow key={order.id} order={order} />
  ))}
</ScrollView>
```

## Memory and cleanup

- Every effect that subscribes (event listener, interval, timeout, observer, websocket, store subscription) MUST return a cleanup that tears it down.
- A fetch started in an effect MUST be abortable via `AbortController` and MUST be aborted on unmount or dependency change.

```tsx
// ✅ Listener and request both cleaned up
useEffect(() => {
  const controller = new AbortController();
  const onResize = () => setWidth(window.innerWidth);
  window.addEventListener("resize", onResize);
  getData({ signal: controller.signal }).then(setData);
  return () => {
    window.removeEventListener("resize", onResize);
    controller.abort();
  };
}, []);
```

```tsx
// ❌ Listener leaks on every mount; in-flight request resolves after unmount
useEffect(() => {
  window.addEventListener("resize", () => setWidth(window.innerWidth));
  getData().then(setData);
}, []);
```

## Loading UX

- A load that replaces a known layout MUST use a skeleton that reserves the final dimensions, not a centered spinner. A spinner over a sized region causes a layout jump when content arrives.
- A spinner is allowed only for an indeterminate action with no predictable layout (a button submit, a full-page boot).
- The required loading, empty, and error states themselves are defined in [`code/components.md`](./code/components.md). This rule governs which loading affordance to pick.

```tsx
// ✅ Skeleton holds the row's real shape; no shift on load
<>{isLoading ? <UserRowSkeleton /> : <UserRow user={user} />}</>
```

```tsx
// ❌ Spinner collapses the layout, then content pushes it open
<>{isLoading ? <Spinner /> : <UserRow user={user} />}</>
```

## CI gates

These gates bind Stacks A and B. No automated performance gate runs on Stack C; its budgets are tracked per release (see Performance budget).

- A Lighthouse CI navigation run (or equivalent) MUST gate merges on lab LCP and CLS against the budget above. A regression past threshold blocks merge.
- A navigation run measures no INP. The lab gate MUST use Total Blocking Time (TBT) as the INP proxy: TBT MUST stay ≤ 200 ms on the mobile profile.
- INP MUST be verified at p75 on production field data, collected with the `web-vitals` library's `onINP`.
- A bundle-size check MUST gate merges and MUST report per-route first-load JS. A route over budget blocks merge.
- The bundle check MUST measure gzipped size, the unit of the budget above. Some tools default to Brotli; configure them for gzip.
- The specific tools are chosen in CI config, not mandated here. The thresholds those tools enforce MUST match the numbers in this file.
