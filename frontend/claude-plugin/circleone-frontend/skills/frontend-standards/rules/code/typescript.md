> Auto-generated rules digest; example blocks are stripped. When a rule is ambiguous or you need to see the correct/incorrect pattern, read the full file: ../../references/code/typescript.md

# TypeScript

Applies to all three stacks. Read [`../conventions.md`](../conventions.md) first. Lint enforcement lives in [`../tooling/lint-format.md`](../tooling/lint-format.md).

## TypeScript version

- The `typescript` package MUST resolve to TypeScript 6.0.x while typed linting is enabled. TypeScript 7 ships no compiler API, so typescript-eslint and `eslint-config-next` cannot load it.
- A project MAY run TypeScript 7's `tsc` for type checking, installed under a separate package alias, as long as `typescript` itself stays on 6.0.x.
- Code MUST compile under TypeScript 6.0 without `ignoreDeprecations`, so the later move to TypeScript 7 stays mechanical.
- On Stack C, the TypeScript version MUST follow the Expo SDK pin (`npx expo install typescript`).

## Required tsconfig flags

These compiler options MUST be set. A project MUST NOT relax them locally without a standards change.

```jsonc
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "erasableSyntaxOnly": true,
    "isolatedModules": true,
    "forceConsistentCasingInFileNames": true,
    "moduleResolution": "bundler",
    "skipLibCheck": true,
  },
}
```

- `exactOptionalPropertyTypes` SHOULD be enabled. Disable per project only when third-party types make it impractical, documented per the exception process.

### Stack C

- `tsconfig.json` MUST extend `expo/tsconfig.base` and set the required flags above on top of it.
- `include` MUST keep the entries Expo adds for typed routes: `expo-env.d.ts` and the hidden `.expo` directory. Expo's docs mark them as required.

## `type` vs `interface`

- Object shapes, unions, and aliases SHOULD use `type`.
- `interface` SHOULD NOT be used except for declaration merging or a cleaner `extends` chain across many shapes.

## `any`

- MUST NOT use `any`.
- Carve-out: where a third-party gap forces it, the `any` MUST be isolated behind a typed wrapper.
- Its `eslint-disable-next-line` MUST carry an `EXCEPTION(typescript)` comment directly above it, naming this carve-out (see [`../conventions.md`](../conventions.md)).

## `unknown` over `any`

- Untrusted input (network, storage, `JSON.parse`, message events) MUST be typed `unknown` and narrowed before use.
- Narrowing at a boundary MUST go through a Zod schema, not manual casts (see [`../security.md`](../security.md)).

## `enum`

- MUST NOT use `enum`. Use a `const` object with `as const` and a derived union type. `erasableSyntaxOnly` makes the compiler enforce this.
- Reason: `enum` emits runtime code, has surprising numeric behavior, and is not a plain value.

## Non-null assertion (`!`)

- SHOULD NOT use `!` to silence a possibly-`undefined` value. Narrow with a guard instead.
- MUST NOT use `!` to defeat `noUncheckedIndexedAccess` on array or record access.
- MAY use `!` in test setup where a fixture is provably present.

## Type assertion (`as`)

- MUST NOT use `as` to force-fit unrelated types or bypass a real type error.
- MUST NOT use the `as unknown as T` double assertion.
- `as const` MAY be used anywhere; it narrows without lying to the compiler.
- An `as` that narrows MUST follow a runtime check that proves the narrower type. A type predicate or a Zod parse SHOULD be preferred, because it narrows without `as`.

## Return type annotations

- Exported non-component functions MUST declare an explicit return type. It pins the contract and prevents accidental widening.
- React components are exempt; the JSX return type is inferred.
- Internal (non-exported) functions MAY rely on inference.

## Discriminated unions for variants

- A type with mutually exclusive variants MUST be a discriminated union with a literal tag. MUST NOT model variants with optional fields or boolean flags.
- Reason: the tag lets the compiler narrow each branch and flags unhandled cases.

