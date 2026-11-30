# Lint and format

Applies to all three stacks. Read [`../conventions.md`](../conventions.md) first. This file is the enforcement backstop the other standards point at. Where another file states a rule, lint enforces it; this file says where that enforcement lives and what blocks merge. The editor setup that mirrors these checks in-loop is in [`editor.md`](./editor.md).

## ESLint baseline

The team's lint rules are one baseline that every repository reproduces in its own `eslint.config.ts`. The baseline is defined by this section, not by a shared file or package.

- Every repository MUST lint with ESLint 10 using a flat config in `eslint.config.ts`, built with `defineConfig` from `eslint/config`.
- A repository with `eslint.config.ts` MUST declare `jiti` ≥ 2.2.0 as a devDependency.
- The config MUST include the baseline:
  - `typescript-eslint` with typed linting (`parserOptions.projectService: true`) and the `strictTypeChecked` preset;
  - `eslint-plugin-react`;
  - `eslint-plugin-react-hooks` ≥ 7 with its `recommended` preset, which includes the React Compiler rules;
  - `eslint-plugin-jsx-a11y` (Stacks A and B);
  - import-order rules.
- MUST NOT add `eslint-plugin-react-compiler`. Its rules now ship in `eslint-plugin-react-hooks`.
- `typescript-eslint` SHOULD be pinned to an exact version, because its strict presets can change in minor releases.
- A baseline plugin that doesn't yet list ESLint 10 in its peer range (today `eslint-plugin-jsx-a11y`, `eslint-plugin-react`, `eslint-plugin-import`) MUST be installed with a package-manager peer override. The override MUST carry a comment linking the upstream issue.
- CI MUST lint a committed fixture with one known accessibility violation, and MUST fail if ESLint doesn't report it. This proves the accessibility rules still run under the override.
- A repository MAY add rules for stack-specific concerns.
- A repository MUST NOT relax or delete a baseline rule to make local code pass. To change the baseline, open an issue (see [`../conventions.md`](../conventions.md)).

```ts
// ✅ eslint.config.ts: the baseline plus the stack's additions (Stack A shown)
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import next from "@next/eslint-plugin-next";

export default defineConfig([
  tseslint.configs.strictTypeChecked,
  { languageOptions: { parserOptions: { projectService: true } } },
  react.configs.flat.recommended,
  reactHooks.configs.flat.recommended,
  jsxA11y.flatConfigs.recommended,
  next.configs["core-web-vitals"],
]);
```

```ts
// ❌ Baseline rules switched off to make local code pass
export default defineConfig([
  // ...baseline
  { rules: { "jsx-a11y/alt-text": "off", "@typescript-eslint/no-explicit-any": "off" } },
]);
```

### Stack A

- The config MUST add `@next/eslint-plugin-next` (`core-web-vitals`). The Next.js rules MUST NOT be disabled wholesale.
- Lint MUST run through the ESLint CLI. `next lint` no longer exists in Next.js 16.

### Stack B

- The config MUST add the TanStack Router plugin rules (`@tanstack/eslint-plugin-router`). File-based route conventions are owned by [`../architecture/vite-react.md`](../architecture/vite-react.md); lint enforces them.

### Stack C

- The config MUST build on `eslint-config-expo/flat`. It provides the React, React Hooks (with the React Compiler rules), and import rules, so those baseline entries come from it. The typed `typescript-eslint` baseline still applies.
- `eslint-plugin-jsx-a11y` does not apply to React Native.

## What lint enforces

This file does not restate rules other files own. Lint is where they are mechanically checked. The enforced set includes, with the owning file:

- `enum` ban and `any` policy (see [`../code/typescript.md`](../code/typescript.md))
- `jsx-a11y` accessibility rules (see [`../accessibility.md`](../accessibility.md))
- No barrel files, no `import *` from large libraries, subpath imports (see [`../performance.md`](../performance.md))
- Tailwind class sorting via Prettier below; config owned by [`../code/styling.md`](../code/styling.md)
- React Hooks rules of hooks and exhaustive-deps (see [`../code/components.md`](../code/components.md))
- No hard-coded user-facing strings: `i18next/no-literal-string` or the project's equivalent rule (see [`../code/i18n.md`](../code/i18n.md))

A rule in this list MUST NOT be weakened in a repo config. If a rule is wrong, change the baseline in this file for everyone (see [`../conventions.md`](../conventions.md)), not locally.

## Prettier

- Prettier MUST be the only formatter. Code style (quotes, spacing, semicolons, line width) MUST NOT be argued in review; the formatter decides.
- The config MUST be committed. Every repository MUST use the options in the block below.
- `prettier-plugin-tailwindcss` MUST be listed last in `plugins` so it runs after any other plugin.
- `tailwindFunctions` MUST list `cn` and `cva` so classes inside them sort too. This MUST match what [`../code/styling.md`](../code/styling.md) requires.

```js
// prettier.config.js, committed; only tailwindStylesheet differs by stack and repository
/** @type {import("prettier").Config & import("prettier-plugin-tailwindcss").PluginOptions} */
export default {
  semi: true,
  singleQuote: false,
  printWidth: 80,
  trailingComma: "all",
  // tailwindcss plugin MUST be last
  plugins: ["prettier-plugin-tailwindcss"],
  tailwindFunctions: ["cn", "cva"],
  // Stacks A and B only (Tailwind v4): the CSS file that imports Tailwind (Stack A path shown)
  tailwindStylesheet: "./app/globals.css",
};
```

```js
// ❌ Tailwind plugin not last; classes will not sort
export default {
  plugins: ["prettier-plugin-tailwindcss", "@trivago/prettier-plugin-sort-imports"],
};
```

### Stacks A and B

- `tailwindStylesheet` MUST point at the CSS entry point that imports Tailwind. On Tailwind v4 the plugin reads the theme from that file; without it, custom utilities sort wrongly. The path resolves relative to the Prettier config.

### Stack C

On Tailwind 3 (NativeWind) the config omits `tailwindStylesheet`. The plugin finds `tailwind.config.js` in the same directory as the Prettier config.

## Pre-commit hooks

- The repository MUST run Husky + lint-staged on commit. The hook MUST run ESLint `--fix` and Prettier `--write` on staged files only, not the whole tree.
- Hooks are a fast local convenience, not the gate. CI re-runs the same checks on the full diff. A passing hook MUST NOT be taken as proof CI will pass.
- A commit MUST NOT be landed with `--no-verify` to skip a failing hook. Bypassing the hook to push broken code is a defect, not a workaround.

```jsonc
// ✅ package.json: staged-only, fix then format
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix --max-warnings=0", "prettier --write"],
    "*.{json,css,md}": ["prettier --write"]
  }
}
```

```jsonc
// ❌ Lints the entire repo on every commit; slow and not staged-scoped
{
  "lint-staged": {
    "*.{ts,tsx}": ["eslint . --fix"]
  }
}
```

## CI checks that block merges

CI is the authoritative gate.

- The lint, format, and type checks below MUST run on every PR and MUST block merge on failure.
- CI MUST install with `pnpm install --frozen-lockfile` from the committed lockfile (see [`../security.md`](../security.md)).
- Lint MUST run with zero tolerance for warnings: `eslint . --max-warnings=0`. A warning is a failure. This is what "lint passes with zero warnings" in the definition of done refers to (see [`../conventions.md`](../conventions.md)).
- Format MUST be verified, not applied, in CI: `prettier --check .`. A formatting drift blocks merge.
- Type check MUST pass with no new errors: `tsc --noEmit`. A new `// @ts-expect-error` without a linked issue MUST NOT merge.

```bash
# ✅ The merge-blocking lint/format/type gate
pnpm install --frozen-lockfile
pnpm exec eslint . --max-warnings=0
pnpm exec prettier --check .
pnpm exec tsc --noEmit
```

### Stack C

- CI MUST generate Expo's types with `pnpm exec expo customize tsconfig.json` before `tsc --noEmit`. The generated types (`expo-env.d.ts`, typed routes) are git-ignored, so a fresh CI checkout doesn't have them.

Stack C CI also runs `expo-doctor`. That rule is owned by [`../architecture/expo-react-native.md`](../architecture/expo-react-native.md).

### Gates owned elsewhere

The performance, accessibility, and security gates are separate CI jobs on the same PR. Each is defined only in its owning file, and this file does not restate them:

- performance: the budget checks, in [`../performance.md`](../performance.md);
- accessibility: the automated scan in end-to-end specs (Stacks A and B), in [`../accessibility.md`](../accessibility.md);
- security: the dependency audit, in [`../security.md`](../security.md).

This file owns only lint, format, and type check.

## Disabling a rule inline

When a rule can be disabled at all, and which exception comment the disable carries, is defined in [`../conventions.md`](../conventions.md#inline-lint-disables). This section covers only the mechanics.

- An inline disable MUST cover a single line and name the specific rule. A bare `eslint-disable` MUST NOT appear.
- The `EXCEPTION(...)` or `SHOULD-EXCEPTION(...)` comment MUST sit directly above the disable.
- A whole-file disable (`/* eslint-disable */` at the top) MUST NOT be used. Disable the one line that needs it.
- `jsx-a11y` and security-related rules are precedence floors. They MUST NOT be disabled except for a carve-out that [`../accessibility.md`](../accessibility.md) or [`../security.md`](../security.md) grants.

```ts
// ✅ Carve-out granted by typescript.md (third-party gap): single line, named rule, EXCEPTION comment
// EXCEPTION(typescript): vendor SDK ships no types; isolated behind this typed wrapper. PR #318.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseVendorPayload(raw: any): User {
  return userSchema.parse(raw);
}
```

```ts
// ❌ No carve-out applies (the type is ours to write), so a reason does not make the disable legal
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- will type it later
const draft: any = loadDraft();
```

```tsx
// ❌ Blanket disable hides every future violation in the file
/* eslint-disable */
```
