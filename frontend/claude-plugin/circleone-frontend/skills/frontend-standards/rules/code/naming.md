> Auto-generated rules digest; example blocks are stripped. When a rule is ambiguous or you need to see the correct/incorrect pattern, read the full file: ../../references/code/naming.md

# Naming

Applies to all three stacks. Stack-specific reserved names are under `### Stack A` / `### Stack B` / `### Stack C` subheadings. Read [`../conventions.md`](../conventions.md) first.

## Files

- All filenames MUST be kebab-case, including component files. The PascalCase lives in the identifier, not the filename.
- A file exporting one component MUST be named after that component in kebab-case.
- A name that a framework or tool reserves MUST keep its required form: routing and file conventions, dynamic-segment syntax, route groups, and generated files. These files are exempt from the two rules above.
- A dot suffix that a tool reads MUST sit between the kebab-case name and the extension: tests (`.test`), stories (`.stories`), and platform files (`.ios`, `.android`, `.native`, `.web`).

### Stack A

Next.js reserved names:

- file conventions: `page.tsx`, `layout.tsx`, `template.tsx`, `default.tsx`, `loading.tsx`, `error.tsx`, `global-error.tsx`, `not-found.tsx`, `route.ts`, `proxy.ts`, `opengraph-image.tsx`;
- segments: `[slug]`, `[...slug]`, `[[...slug]]`, `(group)`.

### Stack B

TanStack Router reserved names: `__root.tsx`, flat route files such as `orders.$id.tsx`, pathless layout routes such as `_app.tsx`, and the generated `routeTree.gen.ts`.

TanStack Start adds the entry files `router.tsx`, `client.tsx`, `server.ts` and `start.ts`, and the suffixes `.server.ts` and `.client.ts`, which Start checks. `.functions.ts` is these standards' suffix for a file of server functions (see [`../architecture/vite-react.md`](../architecture/vite-react.md)).

### Stack C

Expo Router reserved names: `_layout.tsx`, `+not-found.tsx`, `+native-intent.tsx`, `(group)/`, `[param].tsx`, `[...rest].tsx`. Route component names are set in [`components.md`](./components.md) (`<Name>Route`).

## Components

- Component identifiers MUST be PascalCase.
- The identifier MUST match the kebab-case filename word-for-word. Files with a reserved name (see [Files](#files)) are exempt.

## Hooks

- Hook names MUST start with `use` followed by PascalCase.
- A function that calls hooks MUST itself be a hook (named `useX`). MUST NOT hide hook calls inside a non-`use` helper.

## Booleans

- Boolean variables, props, and state MUST read as a yes/no question: prefix with `is`, `has`, `should`, or `can`.
- MUST NOT name a boolean after the thing it gates without a prefix (`open`, `disabled` as local state).
- A prop that mirrors a platform or registry API MAY keep that API's name (`open`, `disabled`, `checked`, `required`), so it passes straight through.

## Event handlers

- Handler props MUST be named `onX` (`onClick`, `onSelect`, `onOrderCreate`).
- Internal handler functions MUST be named `handleX` (`handleClick`, `handleSubmit`).
- The two MUST line up: an `onX` prop is wired to a `handleX` function.

### Stack C

React Native has no `onClick`. The press handler prop is `onPress` (and `onLongPress`), wired to a `handleX` function like any other handler.

## Constants

- Module-level true constants (fixed, compile-time, never reassigned) MUST be SCREAMING_SNAKE_CASE.
- Configuration objects and runtime-derived values MUST use camelCase. MUST NOT use SCREAMING_SNAKE_CASE for them.

## Types

- Type and interface names MUST be PascalCase.
- MUST NOT use Hungarian prefixes: no `I` prefix on interfaces, no `T` prefix on types.
- Props types MUST be `XProps`; Zod-derived form value types MUST be `XValues` (see [`forms.md`](./forms.md)).

## Generics

- A single generic parameter MAY be `T`.
- With more than one generic parameter, names MUST be descriptive (`TData`, `TError`, `TValue`), not `T`, `U`, `V`.

