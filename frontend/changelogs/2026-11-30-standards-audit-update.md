# 2026-11-30: Standards audit update

## Summary

The frontend standards and the `circleone-frontend` plugin were audited end to end, then updated in three rounds. The audit had four goals:
- close the gaps for **Stack C** (Expo + React Native), which the standards had not covered;
- fix rules that contradicted each other or the frameworks;
- repair examples that taught wrong APIs;
- bring every version-sensitive rule up to date with upstream: Next.js 16.4, React 19 and React Compiler, Vite 8, TanStack Query 5.102+, Zod 4, Tailwind v4, Expo SDK 58, WCAG 2.2, ESLint 10 and TypeScript 6/7.

Testing was rewritten around **critical flows** and **tests as the harness for AI agents**. Coverage gates were removed.

## Action needed in app repositories

### All stacks

- [ ] **Package manager.** Use **pnpm**, pinned in the `packageManager` field.
  - Set `minimumReleaseAge` ≥ 1440 and declare `allowBuilds`.
  - Add a release-age cooldown to Renovate/Dependabot.
  - CI runs `pnpm install --frozen-lockfile` and `pnpm audit --audit-level high`.
- [ ] **ESLint.** Lint with **ESLint 10**, reproducing the baseline in `tooling/lint-format.md`:
  - typed `typescript-eslint` (`projectService`, `strictTypeChecked`);
  - `eslint-plugin-react-hooks` ≥ 7, which includes the React Compiler rules;
  - jsx-a11y on the web stacks;
  - documented peer overrides for plugins that don't list ESLint 10 yet;
  - an accessibility canary fixture in CI.
- [ ] **TypeScript.** Keep `typescript` on **6.0.x** while typed linting is on. Add `noImplicitReturns` and `erasableSyntaxOnly` to `tsconfig`.
- [ ] **React Compiler and memoization.** Turn React Compiler **on**. New code adds no `memo` / `useMemo` / `useCallback` for performance, and no `forwardRef`.
- [ ] **Testing:**
  - remove coverage thresholds from CI;
  - write the critical-flow list in `e2e/critical-flows.md`;
  - make sure one `test` command runs the whole suite and is named in the README and `AGENTS.md`/`CLAUDE.md`.
- [ ] **Accessibility.** Target **WCAG 2.2 AA**. Add axe scans to the web end-to-end specs.
- [ ] **i18n.** Follow the new `code/i18n.md`: no hard-coded user-facing strings, typed keys, locale-aware formatting and casing.
- [ ] **Exception comments.** A carve-out that a MUST rule allows uses `// EXCEPTION(<topic>): …`. `SHOULD-EXCEPTION` is now only for SHOULD deviations.
- [ ] **AI agents:**
  - add `"autoUpdate": true` to the `circleone` entry in `.claude/settings.json`;
  - each developer installs once with `claude plugin install circleone-frontend@circleone --scope project`;
  - see `AI-PLUGIN-SETUP.md`.

### Stack A (Next.js)

- [ ] **Version and config.** Next.js **≥ 16.4.5**. Set `partialPrefetching: true` alongside `cacheComponents: true`.
- [ ] **Server Actions:**
  - call `updateTag` for read-your-own-writes;
  - check resource ownership;
  - return minimal results;
  - keep data access in a `server-only` layer.
- [ ] **Boundaries and request APIs:**
  - add `app/global-error.tsx`;
  - `error.tsx` offers recovery through the `retry` prop;
  - await `params`, `searchParams`, `cookies()` and `headers()`.
- [ ] **Env.** Split env into `config/env.server.ts` (`server-only`) and `config/env.client.ts` (static `NEXT_PUBLIC_` references).
- [ ] **CSP.** Hash-based, strict, through Next.js Subresource Integrity, with no nonce-based CSP. SRI is experimental in Next.js; the team adopted it knowingly.
- [ ] **Bundles and images:**
  - analyze bundles with `next analyze`;
  - for `next/image`, replace `priority` with `preload`, set `images.qualities`, and use `remotePatterns`.

### Stack B (Vite + React + TanStack Router)

- [ ] **Loaders.** Use `await context.queryClient.query({ ...query, staleTime: "static" })`. `ensureQueryData` is deprecated (TanStack Query ≥ 5.102).
- [ ] **Router config:**
  - `defaultPreloadStaleTime: 0` and `defaultPreload: "intent"`;
  - typed router context and `Register`;
  - `loaderDeps` for search-driven loaders;
  - root `errorComponent` / `notFoundComponent`, and Suspense-aware error recovery.
- [ ] **Vite:**
  - Vite 8: `build.rolldownOptions`, `oxc`, `@vitejs/plugin-react` v6;
  - an absolute `@` alias, or `resolve.tsconfigPaths`;
  - pass Zod 4 schemas straight to `validateSearch`.
- [ ] **CSP.** Hash-based strict CSP for the statically served SPA.

### Stack C (Expo + React Native)

- [ ] **Testing:**
  - unit and integration tests use **Jest with `jest-expo`** and React Native Testing Library; with RNTL 14 on SDK 58, the API is async;
  - end-to-end tests use **Maestro** flows that select by `testID`.
- [ ] **Auth routes.** Gate auth groups with **`Stack.Protected`**.
- [ ] **Token storage.** Auth tokens live only in **`expo-secure-store`**, through one module, and travel in an `Authorization` header.
- [ ] **Accessibility.** Use the **`accessibility*` props** and never mix them with `aria-*`/`role` on one element. Touch targets are at least 44 pt / 48 dp, with a hard floor of 28. Respect font scaling and Reduce Motion.
- [ ] **Styling.** Stay on the stable NativeWind release (4.x on Tailwind 3.4), with **`tailwind-merge` 2.6** to match Tailwind 3.
- [ ] **Forms:**
  - inputs stay visible above the keyboard;
  - `returnKeyType` / `onSubmitEditing` move focus to the next input, and the last one submits;
  - TanStack Form validation uses `revalidateLogic()` + `onDynamic`.
- [ ] **TypeScript.** `tsconfig` extends `expo/tsconfig.base`.
- [ ] **Expo commands.** Use `pnpm exec expo install` (`--fix` on SDK upgrades) and `pnpm dlx expo-doctor` in CI. Development uses a dev build.

## What changed, by file

- **`conventions.md`:**
  - the Tailwind and registry rules now also cover Stack C;
  - new exception model (`SHOULD-EXCEPTION` vs `EXCEPTION`, inline lint disables);
  - example policy: examples are fragments that use real APIs; literal UI strings only for readability;
  - glossary: the registry is on Base UI.
- **`testing.md`:** rewritten.
  - critical flows;
  - tests written from expected behavior, and human review of AI-written tests;
  - one-command deterministic harness;
  - runners per stack (Vitest / Jest);
  - tests next to the code, beside the file or in `__tests__/`;
  - Maestro for Stack C;
  - Vitest `projects`, Storybook `addon-vitest`, Playwright web-first assertions.
- **`security.md`:**
  - Stack C token storage, deep links, WebView, OAuth PKCE and transport rules;
  - pnpm supply-chain rules;
  - CSP per stack: Stack A via SRI, Stack B hash-based;
  - Trusted Types (SHOULD);
  - `EXPO_PUBLIC_`.
- **`accessibility.md`:**
  - WCAG 2.2 AA, with rules for the new criteria;
  - accessibility CI gate (axe);
  - Stack C rules with the `accessibility*` props;
  - the design-craft rules moved to `code/styling.md` ("Visual craft").
- **`performance.md`:**
  - React Compiler with a single memoization rule;
  - Lighthouse gate on LCP/CLS, plus TBT ≤ 200 ms as the INP proxy, with INP from field data;
  - `next analyze`, `next/image` updates and import guidance;
  - Stack C budgets and rules.
- **`architecture/nextjs.md`:**
  - version floor, `partialPrefetching`, `updateTag`;
  - Server Action security;
  - `global-error.tsx` and `retry`;
  - awaited request APIs and segment-config limits;
  - env split;
  - examples fixed.
- **`architecture/vite-react.md`:** Query `query()` loaders, the Vite 8 baseline, router config and route boundaries, Zod 4, env hardening.
- **`architecture/expo-react-native.md`:**
  - `Stack.Protected`, SDK 58 Expo Router updates;
  - dependency and SDK-upgrade rules, pnpm commands;
  - the EAS MUST was removed.
- **`code/components.md`:**
  - default-export rules per framework;
  - folder names match the architecture trees;
  - Suspense-aware required states;
  - Stack C boundaries and primitives;
  - no `forwardRef` in new components.
- **`code/styling.md`:**
  - Stack C (NativeWind) section;
  - Base UI as the registry base;
  - Tailwind v4 trailing `!`, `tw-animate-css` + `shadcn/tailwind.css`, `tailwindStylesheet`, the `cn` package;
  - "Visual craft".
- **`code/forms*.md`:**
  - error contract adds `aria-describedby`;
  - TanStack `revalidateLogic()` + `onDynamic`, server errors through `onSubmitAsync`;
  - RHF `onBlur` on non-text controls, with input/output generics;
  - Base UI control wiring;
  - Stack C wiring, keyboard and focus.
- **`code/naming.md`:** reserved framework file names per stack, the platform/registry prop exemption, Stack C notes.
- **`code/typescript.md`:**
  - version rule (TS 6.0.x);
  - `noImplicitReturns` and `erasableSyntaxOnly`;
  - the Stack C tsconfig base;
  - keyword fixes.
- **New `code/state-and-data.md`:** where state lives, TanStack Query v5 rules, Zustand 5, Jotai 3, Context, shared types.
- **New `code/i18n.md`:** library-neutral i18n rules, plus Stack C specifics.
- **`tooling/lint-format.md`:** the ESLint baseline as a documented concept, pnpm commands, Prettier `tailwindStylesheet`, gates owned by their topic files.
- **`tooling/editor.md`:** current VS Code settings keys, required config blocks kept in the plugin digest, Stack C extensions.

## Removed or relaxed

- **Coverage thresholds** as a merge gate (all stacks).
- **"Vitest only, MUST NOT introduce Jest"**, now scoped to Stacks A and B.
- **The single shared `eslint.config.ts` file** at the repository root, replaced by a documented baseline.
- **"Builds MUST go through EAS"** (Stack C). There is no policy on Expo cloud services for now.
- **Radix as the implied registry base.** The web registry now declares Base UI; a move to UI SDK is planned once it is stable.
- **The design-craft rules no longer sit in `accessibility.md`,** so they no longer override other files as an accessibility floor.

## Plugin and repository

- **Plugin content.** `tooling/` is now bundled. Long digests start with a contents line.
- **Skill.** It routes to the new files, tells agents to run the project's tests, and its definition of done includes tests.
- **Companion plugins.** The setup guide has a new section; the first is Modern Web Guidance for Stacks A and B. The standards win on conflict.
- **Claude Code setup.** It documents `autoUpdate`, the per-developer install step, and credential-helper auth for the private repo.
- **Repository:**
  - CI checks plugin sync, Markdown links, manifests and `claude plugin validate`;
  - `.gitattributes` and `.editorconfig` enforce LF;
  - the stale `marketplace.json.example` is deleted.
