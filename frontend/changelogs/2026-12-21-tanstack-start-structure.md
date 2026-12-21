# 2026-12-21: TanStack Start in Stack B

## Summary

Stack B now covers server-rendered apps on **TanStack Start**. Until now the stack was a client-side SPA only, and Start was out of scope. `architecture/vite-react.md` has a new section, "TanStack Start (server-rendered apps)", with the rules that differ under Start, and a second folder tree. `security.md` has the rules a server needs.

The layout keeps what Stack B already has (thin routes, `features/`, `domains/`, `shared/`, `config/`) and adds only the server's parts:

- Start's entry files stay at their default paths, and only the ones a project needs exist;
- the router and the `QueryClient` are created per request, in `getRouter()`;
- server-only code is marked by its file name (`.server.ts`), which Start checks when it builds, and a file that both sides load uses it only in the places the compiler removes from the client bundle;
- server functions live in the owning domain (`<domain>.functions.ts`), and server routes in `src/routes/`;
- `src/routes/` holds route files only.

Three sets of rules cover what a server adds:

- **Endpoints.** A server function and a server route are HTTP endpoints anyone can call. Each validates its input and authorizes inside its handler.
- **Pages.** An indexable page renders its own title and description on the server and answers 404 or 301 with the real status.
- **CSP.** An app that renders per request uses a nonce-based strict CSP, with a new nonce for every response.

Start itself fixes only the entry files and `src/routes/`. Where its documentation has a convention (the `.server.ts` and `.functions.ts` suffixes), the standard follows it; everywhere else it keeps this stack's layout. The rules were checked against the source of `@tanstack/react-start` 1.170.1, and the server-boundary rules against a production build and the dev server.

The SPA rules do not change. One thing is not part of this update: "`src/routes/` holds route files only" binds TanStack Start apps. The route generator behaves the same way in an SPA, so the rule could later cover the whole stack.

## Action needed in app repositories

### Stack A (Next.js)

None.

### Stack B (Vite + React + TanStack Router), SPA

None.

### Stack B on TanStack Start

- [ ] **Entry files.** Keep `src/router.tsx`, `src/client.tsx`, `src/server.ts` and `src/start.ts` at Start's default paths. Remove one that only repeats Start's default.
- [ ] **Router.** `router.tsx` exports `getRouter()`, which returns a new router and a new `QueryClient` on every call and connects them with `setupRouterSsrQueryIntegration`. No router or client at module scope. The hand-written `Register` declaration may go: the generated route tree declares it.
- [ ] **CSRF.** If the project has a `start.ts`, it exports `startInstance` and its `requestMiddleware` includes `createCsrfMiddleware({ filter: (ctx) => ctx.handlerType === "serverFn" })`. Without the filter, pages opened from another site answer 403.
- [ ] **Server-only code.** Name every module that only the server may load `<name>.server.ts`. Leave `importProtection` at its defaults. In a file both sides load, use server-only code only inside a server function's `.handler()`, a route's `server.handlers`, a middleware's `.server()`, `createServerOnlyFn`, or the `.server()` branch of `createIsomorphicFn`; never in a loader. Keep `verbatimModuleSyntax` on.
- [ ] **Server functions.** Define them in `domains/<domain>/<domain>.functions.ts`, with their server-only helpers in `<domain>.server.ts`. None in route or component files. Each validates its input with `.validator()`, authorizes inside its handler (ownership, not only a session, with the identity read on the server), uses `POST` when it changes data or takes sensitive input, and returns only what the UI needs. A `GET` that returns protected data answers with `Cache-Control: private, no-store`.
- [ ] **Server routes.** API endpoints under `src/routes/api/`; endpoints with a conventional URL (`healthz`, `sitemap.xml`) at that URL. Each handler parses its input with Zod and authorizes inside the handler. One that changes data under cookie authentication declares `createCsrfMiddleware()`.
- [ ] **Routes folder.** Move tests, components and helpers out of `src/routes/` into `features/` or `domains/`. No `-` prefixed files.
- [ ] **Rendering mode.** Group routes that share a mode (for example client-only screens behind sign-in) under one pathless layout route that sets `ssr`.
- [ ] **Pages.** Every indexable page sets its title and description in the route's `head`. Loaders answer a missing record with `throw notFound()` and a moved one with `throw redirect()` and `statusCode: 301`. A page that must not be indexed sends `X-Robots-Tag: noindex` or a `robots` meta tag.
- [ ] **CSP.** A nonce-based strict CSP, sent by the server as a header with every page, with a new random nonce for every response, passed to the router as `ssr: { nonce }` in `getRouter()`. No reuse of a response that carries a nonce from a cache. A prerendered page is built without a nonce and uses hashes.
- [ ] **Config.** `config/env.server.ts` is the one module that reads and validates `process.env`; `config/env.ts` stays the reader of `import.meta.env`. A project that promotes one build through its environments keeps per-environment values out of `VITE_` variables.
- [ ] **Vite.** `tanstackStart()` before `@vitejs/plugin-react`, and no separate `tanstackRouter()`. Git-ignore `.tanstack/` and the build output.

### Stack C (Expo + React Native)

None.

## What changed, by file

- **`architecture/vite-react.md`:**
  - the introduction names the two shapes of the stack, SPA and TanStack Start;
  - new section "TanStack Start (server-rendered apps)": entry files, the server boundary (with a note on `verbatimModuleSyntax`), server functions and server routes (with their validation and authorization rules), rendering mode, pages with their status codes and head, the routes folder, config on the server, Vite config and generated files;
  - the router setup, code splitting, env and Vite config sections say which of their rules take another form under Start;
  - two new forbidden patterns: a module-scope router or `QueryClient`, and server-only code imported into a module the browser loads;
  - "Sample folder structure" has two trees, "SPA" (unchanged) and "TanStack Start".
- **`security.md`:**
  - trust boundaries: a server function validates its input, and a server route handler parses its params, query and body;
  - authorization: new Stack B rule for server functions and server routes;
  - CSP: a per-request TanStack Start app uses a nonce-based strict CSP, with rules for the nonce and for caching.
- **`conventions.md`:** Stack B is named as an SPA or a TanStack Start app.
- **`code/naming.md`:** Stack B reserved names add pathless layout routes, Start's entry files and the `.server.ts`, `.client.ts` and `.functions.ts` suffixes.
- **`code/components.md`:** Stack B notes that `src/server.ts` default-exports the server entry.
- **`code/state-and-data.md`:** a server-rendered Stack B app creates its `QueryClient` per request.
- **`testing.md`:** on TanStack Start, test files do not live under `src/routes/`.
- **`README.md`** and the plugin's `SKILL.md`: Stack B names TanStack Start, and the skill tells the two shapes apart by the `@tanstack/react-start` dependency.

## Removed or relaxed

- **"TanStack Start (SSR, server functions) is out of scope"** for Stack B. A project may now use it; it records the choice as an architecture decision.
- **The hash-based CSP** no longer binds a TanStack Start app that renders per request. It still binds the SPA, and prerendered pages use hashes too.

## Plugin and repository

- **Plugin content.** The `rules/` and `references/` copies of the seven changed files are regenerated.
