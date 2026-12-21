# Security

Applies to all three stacks. Rules that only make sense in a browser (CSP, `dangerouslySetInnerHTML`, `target="_blank"`) bind Stacks A and B. Read [`conventions.md`](./conventions.md) first. Security is a precedence floor: a rule here overrides any rule elsewhere that would weaken it.

## Trust boundaries and input validation

- Every value crossing a boundary (network response, form, URL or search params, route params, `postMessage`, storage, file) MUST be parsed and validated with Zod before use. MUST NOT treat a TypeScript type as a runtime guarantee.
- API responses MUST be validated with `.parse` / `.safeParse`. MUST NOT cast an untrusted payload with `as`.
- Client-side validation is UX, not security. The same validation MUST run on the server (Server Action, server function, route handler, or API). See [`code/forms.md`](./code/forms.md) and [`code/state-and-data.md`](./code/state-and-data.md).

```ts
// ✅ Untrusted payload is parsed; only valid data flows on
const user = UserSchema.parse(await res.json());
```

```ts
// ❌ A lie to the compiler; malformed data crashes deep in the UI
const user = (await res.json()) as User;
```

### Stack B

- URL and search params MUST be validated with `validateSearch` (Zod) on the route before any component reads them.
- On TanStack Start, a server function and a server route are HTTP endpoints that anyone can call with any input. A server function that takes input MUST validate it with `.validator()`: a Zod schema, or for `FormData` a function that reads the fields and parses them with Zod. A server route handler MUST parse its params, query and body with Zod before use.

### Stack C

- Deep-link params, push-notification payloads, and reads from SecureStore or AsyncStorage are boundaries. They MUST be parsed with Zod before use.
- Deep links MUST NOT carry tokens or PII. Another app can claim the same custom scheme, so a deep link is not a private channel.

```tsx
// ✅ Route params from a deep link are parsed before use
const { id } = OrderParamsSchema.parse(useLocalSearchParams());
```

```tsx
// ❌ The generic is a type assertion; nothing checks the incoming link
const { id } = useLocalSearchParams<{ id: string }>();
```

## Output and injection

- `dangerouslySetInnerHTML` MUST NOT be used, except for HTML from an approved source.
- Each use MUST sanitize the HTML (DOMPurify or equivalent) and MUST carry an `EXCEPTION(security)` comment naming the source (see [`conventions.md`](./conventions.md)).
- MUST NOT build HTML or URLs by concatenating user input. Rely on the framework's escaping so user input never becomes code.
- An `href` or `src` derived from user or external data MUST be checked against an allowlist of schemes (`http`, `https`, `mailto`). MUST NOT allow `javascript:` URLs.
- An external link with `target="_blank"` MUST set `rel="noopener noreferrer"`.

```tsx
// ✅ Sanitized at the boundary, carve-out named
function ArticleBody({ article }: ArticleBodyProps) {
  // EXCEPTION(security): CMS article HTML is an approved source; sanitized with DOMPurify. PR #401.
  return <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(article.html) }} />;
}
```

```tsx
// ❌ Raw user/CMS HTML straight into the DOM: stored XSS
<div dangerouslySetInnerHTML={{ __html: comment.body }} />
```

### Stack C

- A URL from user or external data MUST be checked against an allowlist of `https:` and `mailto:` before it reaches `Linking.openURL`, `WebBrowser`, or a `WebView`.
- HTML rendered in a `WebView` or DOM component MUST be sanitized and MUST carry an `EXCEPTION(security)` comment, as for `dangerouslySetInnerHTML` above.
- Every `WebView` MUST set `onShouldStartLoadWithRequest` and allow navigation only to allowlisted origins.

## Authentication and tokens

- Auth tokens and session identifiers MUST be stored in `httpOnly`, `Secure`, `SameSite` cookies. MUST NOT store them in `localStorage`, `sessionStorage`, or a non-`httpOnly` cookie.
- MUST NOT place a token anywhere JavaScript can read it for convenience. If JS can read it, an XSS can exfiltrate it.
- Sign-out MUST invalidate the session server-side, not only delete the client cookie.

```ts
// ✅ Set server-side, unreadable by JS
res.cookies.set("session", token, {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
});
```

```ts
// ❌ Readable by any script on the page
localStorage.setItem("token", token);
```

### Stack C

A native app has no `httpOnly` cookie jar. The platform keystore (iOS Keychain, Android Keystore) plays that role, so the cookie rule above is replaced by these:

- Auth tokens MUST be stored only in `expo-secure-store`, through one module, and sent as an `Authorization` header.
- MUST NOT store tokens in AsyncStorage, MMKV, persisted client state, `EXPO_PUBLIC_*` variables, or logs.
- Native auth SHOULD NOT depend on cookies.
- Sign-out MUST invalidate the session server-side and MUST delete the SecureStore entries.
- Keychain entries survive an app uninstall on iOS. The app MUST clear stale tokens on the first launch after a fresh install.
- Non-secret persisted values (flags, preferences) MUST go through one typed storage module with namespaced keys. MUST NOT read or write AsyncStorage directly from features.
- OAuth sign-in MUST use the authorization code flow with PKCE, opened in the system browser.

```ts
// ✅ One module owns the tokens; only it touches SecureStore
// domains/auth/session.ts
import * as SecureStore from "expo-secure-store";

export async function saveSession(session: Session) {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, session.accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, session.refreshToken);
}
```

```ts
// ❌ Unencrypted storage, readable from a device backup
await AsyncStorage.setItem("token", session.accessToken);
```

## Authorization

- Authorization MUST be enforced server-side on every protected action and data fetch. A client-side check is UX only and MUST NOT be the only gate.
- Hiding a button, link, or route MUST NOT be treated as access control. The endpoint behind it MUST re-check identity and permission.

```ts
// ✅ Server re-checks before doing the work
export async function deleteOrder(id: string) {
  const user = await requireUser();
  if (!user.can("order:delete")) throw new ForbiddenError();
  // ...
}
```

```tsx
// ❌ "Authorization" that any user can bypass by calling the endpoint directly
<>{user.isAdmin && <DeleteOrderButton id={id} />}</>
```

### Stack A

- Server Actions and route handlers MUST verify the caller's identity and permission before doing work. A Proxy (`proxy.ts`) redirect is a convenience, not the authorization.

### Stack B

- On TanStack Start, a server function or server route that reads or changes protected data MUST verify the caller's identity and permission inside its handler, or in a middleware declared on it. A redirect in a route's `beforeLoad` is a convenience, not the authorization: the endpoint is reachable without the page.
- The caller's identity MUST come from the session the server reads, never from `context` that a client middleware sent.
- A server route that changes data under cookie authentication MUST declare `createCsrfMiddleware()` in its `server.middleware`. The CSRF check in `start.ts` covers server functions only. Details are in [`architecture/vite-react.md`](./architecture/vite-react.md).

## Transport

### Stack C

- Cleartext HTTP MUST stay disabled in release builds. MUST NOT enable `NSAllowsArbitraryLoads` (iOS) or `usesCleartextTraffic` (Android).
- SSL pinning MAY be enabled only with a certificate-rotation plan. It is off by default: a rotated certificate breaks every installed build that pins the old one.

## Environment variables and secrets

- Only non-sensitive, public values MAY carry the `NEXT_PUBLIC_` (Stack A), `VITE_` (Stack B), or `EXPO_PUBLIC_` (Stack C) prefix. Anything prefixed is shipped in the client bundle or app binary and is public forever.
- A secret (API key, database URL, signing key, private token) MUST NOT carry a public prefix and MUST NOT be read in client code.
- Secrets MUST NOT be committed. `.env*` files holding real values MUST be gitignored; a committed `.env.example` lists the keys with empty values.

```ts
// ✅ Public, safe to ship
const url = process.env.NEXT_PUBLIC_SITE_URL;
```

```ts
// ❌ Secret behind a public prefix: now in the client bundle, forever
const key = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;
```

## Third-party scripts and CSP

CSP binds Stacks A and B.

- A third-party script MUST go through the approval process in [`performance.md`](./performance.md).
- A Content Security Policy MUST be served.
- Subresource Integrity (SRI) SHOULD be set on externally hosted scripts where the host supports it.
- The CSP SHOULD enforce Trusted Types (`require-trusted-types-for 'script'`). Roll it out in report-only mode first (`Content-Security-Policy-Report-Only`), then enforce once no violations are reported.

### Stack A

Stack A uses the hash-based CSP that Next.js offers through Subresource Integrity: at build time, Next.js hashes the app's JavaScript files and adds an `integrity` attribute to their script tags. Nonces are not an option. Next.js applies a nonce only to dynamically rendered pages and states that "Partial Prerendering (PPR) is incompatible with nonce-based CSP", which conflicts with Cache Components (see [`architecture/nextjs.md`](./architecture/nextjs.md)).

SRI is experimental in Next.js (`experimental.sri`) at the time of writing. The team adopted it knowingly.

- `next.config.ts` MUST enable SRI with `experimental.sri.algorithm` set to `"sha256"`, `"sha384"`, or `"sha512"`.
- The CSP MUST be a static `Content-Security-Policy` header returned by `headers()` in `next.config.ts` for every path (`source: "/(.*)"`).
- The policy MUST keep the script-related directives of the Next.js "CSP configuration with SRI" policy in the snippet below (`script-src`, `object-src`, `base-uri`). Origins the app needs MAY be added to fetch directives, such as an API host in `connect-src`.
- `style-src` MAY add `'unsafe-inline'`. Base UI positions overlays with inline `style` attributes, and React `style` props render as attributes, so a strict `style-src` breaks them. Strict CSP targets script execution; inline styles are a lower risk.
- The production `script-src` MUST NOT include `'unsafe-inline'` or `'unsafe-eval'`. In development it MAY add `'unsafe-eval'`, which React uses for debugging information.
- Stack A MUST NOT use a nonce-based CSP. A nonce requires dynamic rendering, so every page would lose its static shell under Cache Components.
- An approved third-party script MUST load by URL from an origin listed in `script-src`. SRI hashes only the app's own build output, so this list is what admits an external script.
- The approval issue MUST record every origin added to `script-src`.
- A third-party script MUST NOT rely on inline or runtime-generated script. Without `'unsafe-inline'` the browser blocks inline script, and SRI "cannot handle dynamically generated scripts".

```ts
// next.config.ts: SRI on, CSP as a static header (Next.js "CSP configuration with SRI")
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const cspHeader = `
  default-src 'self';
  script-src 'self'${isDev ? " 'unsafe-eval'" : ""};
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data:;
  font-src 'self';
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  upgrade-insecure-requests;
`;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    sri: { algorithm: "sha256" },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: cspHeader.replace(/\n/g, ""),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
```

### Stack B

- The SPA is served statically, so it MUST use a hash-based strict CSP: `script-src 'sha256-…' 'strict-dynamic'; object-src 'none'; base-uri 'none'`.
- A TanStack Start app that renders its pages per request MUST use a nonce-based strict CSP instead: `script-src 'nonce-…' 'strict-dynamic'; object-src 'none'; base-uri 'none'`. Its pages carry inline scripts that differ per response, so they cannot be hashed when the app is built. The server MUST send the policy as a response header with every page; Start sends none itself.
- The nonce MUST be new for every response and come from a cryptographic random source, with at least 128 bits. It MUST be passed to the router as `ssr: { nonce }` when `getRouter()` creates the router: Start reads it before the page loads and puts it on the scripts it renders.
- A response that carries a nonce MUST NOT be reused from a cache (`Cache-Control: no-store` or `no-cache`).
- A page prerendered at build time cannot carry a per-response nonce. It MUST be built without one, and its policy MUST list the hash of every inline script on that page. Start does not compute those hashes.
- The CSP MUST NOT include `'unsafe-inline'` or `'unsafe-eval'` for scripts.
- Third-party hosts MUST NOT be added to `script-src`. The approval issue is the record of which scripts may load.

### Stack C

CSP does not apply to native views. Web content in a `WebView` or DOM component is covered by the Stack C rules under Output and injection.

## File uploads

- Uploads MUST be constrained by an allowlist of type (MIME and extension) and a maximum size, enforced server-side. Client checks are UX only.
- File type MUST be verified server-side by content (magic bytes), not by extension or the client-sent MIME alone.
- Uploaded files MUST be scanned or validated, and MUST NOT be served from a path that can execute them. Serve user content from a separate origin or bucket where possible.

## Logging

- Logs MUST NOT contain secrets, auth tokens, passwords, full request or response bodies, or PII (email, phone, address, payment data).
- Error reporting (Sentry or equivalent) MUST scrub tokens and PII before sending.
- MUST NOT `console.log` request payloads or user objects in production code paths.

```ts
// ✅ Identify by a non-sensitive id only
logger.info("checkout completed", { orderId });
```

```ts
// ❌ Dumps PII and possibly a token into the log sink
logger.info("checkout completed", { user, request });
```

## Dependencies

- Every repository MUST use pnpm. The `packageManager` field in `package.json` MUST pin its version.
- The lockfile (`pnpm-lock.yaml`) MUST be committed and MUST be the source of installed versions.
- CI MUST install with `pnpm install --frozen-lockfile`.
- CI MUST run `pnpm audit --audit-level high`. A high or critical advisory MUST block merge until it is resolved or explicitly accepted via an issue.
- pnpm `minimumReleaseAge` MUST be at least `1440` (minutes, so one day).
- `minimumReleaseAgeExclude` MAY list a package for an urgent security fix, with a comment linking the advisory.
- Packages allowed to run install scripts MUST be declared in `allowBuilds`.
- Automated update tools (Renovate, Dependabot) MUST apply a release-age delay (cooldown) to version updates. Security updates are exempt and go out immediately.
- npm and GitHub accounts with publish or merge rights MUST use phishing-resistant MFA.
- A new dependency MUST be vetted (maintenance, adoption, transitive weight) before adding. Bundle cost rules are in [`performance.md`](./performance.md).
- Production dependencies MUST NOT be installed from arbitrary git URLs or unpinned tags.
