> Auto-generated rules digest; example blocks are stripped. When a rule is ambiguous or you need to see the correct/incorrect pattern, read the full file: ../../references/code/forms-tanstack-form.md

# Forms: TanStack Form

Library-specific wiring for new projects on TanStack Form. The library selection rule and all shared form rules (validation, types, primitives, error contract, messages, defaults, grouping, reset) live in [`forms.md`](./forms.md). This file covers only TanStack Form wiring.

## Setup

- The form instance MUST be created with `useForm`, with `validationLogic: revalidateLogic(…)` and the Zod schema under `validators.onDynamic`.
- `defaultValues` MUST cover every field (see [`forms.md`](./forms.md)).

On Stack A, this is the same schema the server uses (see [`forms.md`](./forms.md)). Where the request runs depends on whether its response can carry field errors (see [Submit](#submit)).

```tsx
import { revalidateLogic, useForm } from "@tanstack/react-form";
import { bugReportSchema } from "@/domains/bug-report/schema";

const form = useForm({
  defaultValues: { title: "", description: "" },
  validationLogic: revalidateLogic({ mode: "blur", modeAfterSubmission: "change" }),
  validators: { onDynamic: bugReportSchema },
  // the request goes in validators.onSubmitAsync or onSubmit: see Submit
});
```

## Validation mode

- Validation MUST use `revalidateLogic` with the schema under `validators.onDynamic`.
- Before the first submit, fields SHOULD validate on blur (`mode: "blur"`). Stack C MAY keep the default `mode: "submit"`.
- After the first submit, fields MUST re-validate on every change (`modeAfterSubmission: "change"`, the default), so a fixed error clears while the user types.
- MUST NOT use a blur-only validator (`validators: { onBlur: schema }`). It leaves a stale error on screen while the user types the fix, and on Stack C tapping a button does not blur the focused input.
- An `onChange` validator MAY be added to a single field that needs live feedback (a strength meter, an availability check).

## Fields

- Every field MUST be rendered through the `form.Field` render prop (the `children` function). MUST NOT manage field values in separate `useState`.
- `isInvalid` MUST be derived as `field.state.meta.isTouched && !field.state.meta.isValid`, then fed into the shared error contract.
- `<FieldError />` MUST receive `field.state.meta.errors`.

## Wiring per control type

### Text controls (Input, Textarea)

- Text controls MUST bind `value={field.state.value}`, `onChange={(e) => field.handleChange(e.target.value)}`, and `onBlur={field.handleBlur}`.

Note: TanStack Form text controls take the value, not a spread. Unlike RHF, there is no `field` object to spread onto the input.

### Value controls (Select, Switch, RadioGroup)

- These MUST bind `field.state.value` and pass only the new value to `field.handleChange` (see [`forms.md`](./forms.md#primitives)).
- A single Select reports `null` when cleared. The handler MUST map `null` to the field's empty value (for example `""`), so the field keeps its declared type.

### Checkbox group

- A checkbox group MUST use `mode="array"` on `form.Field` and the array helpers `field.pushValue` / `field.removeValue`. The `<FieldGroup />` MUST carry `data-slot="checkbox-group"`.

## Submit

- The `<form>` `onSubmit` MUST call `e.preventDefault()` then `form.handleSubmit()`. MUST NOT read values out of component state.
- The submit control MUST be disabled while submitting, read from `form.state.isSubmitting` via `form.Subscribe`.

Where the request runs:

- A request whose response can carry field errors MUST run in `validators.onSubmitAsync` (see [Server errors](#server-errors)).
- A request whose response cannot carry field errors MAY run in `onSubmit`.
- Both handlers receive the form's input values, not the schema's output. When the schema has defaults, coercion, or transforms, the handler MUST pass the values through `schema.parse(value)` before using them.
- The reset after success MUST use the `formApi` argument: `onSubmit: ({ formApi }) => formApi.reset()`. Referencing `form` inside its own `useForm` call breaks type inference (TS7022).

## Arrays

- Dynamic arrays MUST use `mode="array"` and access items by bracket-notation field names (`emails[${index}].address`).
- Add and remove MUST go through `field.pushValue` and `field.removeValue`. MUST NOT splice `field.state.value` directly.

- Array items MAY be keyed by index, as [`components.md`](./components.md) allows for TanStack Form arrays. TanStack Form addresses items by positional name (`emails[${index}]`) and has no per-item id like RHF's `field.id`. Removal through `field.removeValue(index)` keeps positions and names aligned.

## Server errors

- Server-side validation failures MUST be surfaced on the offending field, not by toast alone.
- `validators.onSubmitAsync` MUST return them as `{ fields: { <name>: { message } } }`. `<FieldError />` renders nothing for a plain string.

## React Native wiring

### Stack C

- Text inputs MUST bind `value={field.state.value}`, `onChangeText={field.handleChange}`, and `onBlur={field.handleBlur}`.
- There is no `<form>` element on native. Submit MUST call `form.handleSubmit()` from the submit button's `onPress` and from the last input's `onSubmitEditing`.

