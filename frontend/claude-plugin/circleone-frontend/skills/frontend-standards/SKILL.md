---
name: frontend-standards
description: Circleone's enforceable frontend coding standards for Stack A (Next.js 16 App Router + TypeScript), Stack B (Vite + React + TanStack Router + TypeScript), and Stack C (React Native + Expo + TypeScript + TanStack Query). Use this skill whenever writing, editing, reviewing, refactoring, or generating ANY frontend code in a Circleone repository — components, hooks, forms, styling (Tailwind, shadcn/ui registry), client/server state (Zustand, Jotai, TanStack Query, Server Actions), routing, folder structure, TypeScript, naming, translations (i18n), tests, accessibility, performance, security, or ESLint/Prettier/editor config — even for small edits and even when the user doesn't mention standards. Also use it when answering questions about how Circleone frontend code should be written or reviewed.
---

# Circleone Frontend Standards

These are enforceable team standards, not suggestions. Code that violates a MUST will be rejected in review, so following them on the first pass saves the whole team a round-trip.

The rules ship in two layers:

- `rules/` — compact digests with every rule but no example code. **Read these by default.**
- `references/` — the full files, where rules are illustrated with ✅ (correct) / ❌ (wrong) code examples. Every `rules/<path>` has its full version at `references/<path>`. Open it whenever a rule is ambiguous, when the right and wrong versions of a pattern look similar (form wiring, cva variants, exception comments), or when you're about to deviate.

Examples are illustrative fragments. Follow the APIs and patterns they show, not their completeness.

**Companion plugins.** On Stacks A and B, the Modern Web Guidance plugin (`modern-web-guidance@googlechrome`), if installed, covers web platform APIs these standards don't. When any companion plugin or skill conflicts with these standards, these standards win.

## Workflow

1. **Identify the stack** of the repository you are working in:
   - **Stack A** — `package.json` depends on `next` (Next.js 16, App Router).
   - **Stack B** — `package.json` depends on `vite` and `@tanstack/react-router`. If it also depends on `@tanstack/react-start`, the app is server-rendered: the "TanStack Start (server-rendered apps)" section of `rules/architecture/vite-react.md` applies too, and so do the TanStack Start bullets under `### Stack B` in `rules/security.md`.
   - **Stack C** — `package.json` depends on `expo` and `react-native`.
   - Rules apply to every stack unless a file has explicit `### Stack A` / `### Stack B` / `### Stack C` subheadings; then apply only the matching one.
   - Tailwind and the component registry apply to Stack C through NativeWind and the native registry; see the `### Stack C` subheadings in `rules/code/styling.md` and `rules/code/components.md`.
   - Browser-DOM-only rules (semantic HTML, CSS files, DOM attributes) do not bind Stack C. Their intent (accessibility, consistent styling) still does.
2. **Read `rules/conventions.md` first** (once per session). It defines the rule keywords, precedence order, exception process, and definition of done. Everything else depends on it.
3. **Read the topic files relevant to the change** (see routing table below) *before* writing code, not after.
4. **Apply the rules while writing.** Don't write code first and patch it to comply afterwards — architecture and form-wiring rules shape the code from the start.
5. **Run the project's test command before presenting the change** (the `test` script; see `rules/testing.md`). If a test fails, fix the code. Change a test's expected value only when the requirement changed, and say which requirement.

## How to read the rules

Rules use RFC 2119 keywords, always uppercase:

- **MUST / MUST NOT** — non-negotiable; blocks merge. Never violate these. If a MUST seems wrong for the situation, say so and suggest the user open an issue against the standards — do not silently deviate.
- **SHOULD / SHOULD NOT** — strong default. Deviate only with a stated reason, marked inline in this greppable format:
  `// SHOULD-EXCEPTION(<file-or-topic>): <reason>. Approved by @<reviewer> in PR #<n>.`
- **MAY** — permitted, no preference.

Some MUST rules name their own carve-outs (for example, raw `<img>` for a data URI). Using a carve-out is not a deviation. When the rule asks for a comment, mark it inline:
`// EXCEPTION(<file-or-topic>): <which carve-out applies and why>. PR #<n>.`

Lines without a keyword are context, not rules.

**Precedence when rules appear to conflict** (higher wins):

1. Security and accessibility rules override anything that would weaken them.
2. Stack-specific rules override general rules for that stack.
3. Topic files override any summary of them (the README, this skill).
4. An explicit keyworded rule overrides assumptions about unstated cases.

If a real conflict survives this order, stop and tell the user — the standards say to open an issue rather than guess.

## Routing table

Read every file whose area the change touches. Most changes touch several (a new form touches forms, components, styling, naming, and accessibility at minimum).

| Change touches | Read |
| --- | --- |
| Folder layout, routing, data fetching, Server Actions, caching (Stack A) | `rules/architecture/nextjs.md` |
| Folder layout, TanStack Router, loaders, code splitting, env vars, TanStack Start (entry files, server functions and routes, server-only code) (Stack B) | `rules/architecture/vite-react.md` |
| Folder layout, Expo Router, protected routes, TanStack Query on native, env vars, native projects (Stack C) | `rules/architecture/expo-react-native.md` |
| Any TypeScript (types, assertions, tsconfig) | `rules/code/typescript.md` |
| Components, compound vs unitary structure, props, conditional rendering, loading/empty/error states | `rules/code/components.md` |
| Styling, Tailwind classes, cva variants, theme tokens, dark mode | `rules/code/styling.md` |
| Names of files, components, hooks, booleans, handlers, types | `rules/code/naming.md` |
| Where state lives, TanStack Query (keys, queries, mutations), Zustand, Jotai, Context, shared types | `rules/code/state-and-data.md` |
| Any form — always start here | `rules/code/forms.md` |
| Forms wired with React Hook Form | `rules/code/forms-react-hook-form.md` |
| Forms wired with TanStack Form | `rules/code/forms-tanstack-form.md` |
| Anything user-facing (markup, focus, contrast, ARIA, motion) | `rules/accessibility.md` |
| Images, fonts, imports, memoization, bundles, third-party scripts | `rules/performance.md` |
| Untrusted input, auth, tokens, env vars, uploads, dependencies | `rules/security.md` |
| User-facing text, translations, locale formatting, case conversion | `rules/code/i18n.md` |
| Tests — critical flows, writing tests from expected behavior, the one-command harness, runners per stack, mocks, end-to-end, flaky policy | `rules/testing.md` |
| ESLint, Prettier, pre-commit hooks, CI lint/format/type gates | `rules/tooling/lint-format.md` |
| VS Code / Cursor settings, recommended extensions, `.editorconfig`, `.gitattributes` | `rules/tooling/editor.md` |

Topics not covered by a rule file: follow the patterns visible in the repository and general best practice, and tell the user the standards don't cover it.

## Definition of done

Before presenting code as finished, verify:

- Complies with every MUST / MUST NOT in the files relevant to the change.
- Every SHOULD deviation carries an inline `SHOULD-EXCEPTION` justification, and every carve-out whose rule asks for a comment carries an `EXCEPTION` comment.
- Lint, format, and type check pass with zero warnings and no new `@ts-expect-error` without a linked issue.
- The tests required by `rules/testing.md` exist, are written from the expected behavior, and pass with the project's test command.
- A change to a critical flow updates that flow's tests.
- User-facing changes implement the required loading, empty, and error states from `rules/code/components.md`.

When reviewing code rather than writing it, cite the specific file and rule for each violation you flag.
