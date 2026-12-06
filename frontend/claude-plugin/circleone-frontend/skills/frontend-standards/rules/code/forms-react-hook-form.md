> Auto-generated rules digest; example blocks are stripped. When a rule is ambiguous or you need to see the correct/incorrect pattern, read the full file: ../../references/code/forms-react-hook-form.md

# Forms: React Hook Form

Library-specific wiring for projects on React Hook Form. The library selection rule and all shared form rules (validation, types, primitives, error contract, messages, defaults, grouping, reset) live in [`forms.md`](./forms.md). This file covers only RHF wiring.

## Setup

- The form instance MUST be created with `useForm` and validated with `zodResolver`.
- Form types SHOULD be inferred from `zodResolver(schema)`, which gives `handleSubmit` the schema's output type.
- Explicit generics MUST use the three-generic form: `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>`. A single generic (`useForm<T>`) pins input and output to one type and conflicts with `zodResolver` once the schema has defaults, coercion, or transforms.
- `defaultValues` MUST cover every field (see [`forms.md`](./forms.md)).

```tsx
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { bugReportSchema } from "@/domains/bug-report/schema";

const form = useForm({
  resolver: zodResolver(bugReportSchema),
  mode: "onTouched",
  defaultValues: { title: "", description: "" },
});
```

## Validation mode

- `mode` MUST default to `onTouched`.
- `onChange` MAY be used only for a field that needs live feedback (a strength meter, an availability check). MUST NOT set `mode: "onChange"` form-wide to mask a validation gap.

## Controller

- Every registry-bound control MUST be wrapped in `<Controller />`. MUST NOT call `register` on registry primitives: one wiring pattern covers every control, and `fieldState` feeds the error contract.
- The invalid state MUST come from `fieldState.invalid` and feed the shared error contract (see [`forms.md`](./forms.md)).

## Wiring per control type

The control determines how `field` connects. Two patterns only.

### Spread `field` (Input, Textarea)

- Text controls MUST spread `field` directly.

### `value` + `onChange` (Select, Checkbox, Switch, RadioGroup)

- Non-text controls MUST bind `field.value` and pass only the new value to `field.onChange`, as in `onValueChange={(value) => field.onChange(value)}` (see [`forms.md`](./forms.md#primitives)). MUST NOT spread `field` onto them; they do not take a native `onChange` event.
- Non-text controls MUST also bind `onBlur={field.onBlur}` on their focusable element (the `SelectTrigger` for a Select). `onTouched` validation starts on the first blur, so without it these controls are never validated before submit.
- Non-text controls SHOULD bind `ref={field.ref}` on the focusable element, so focus moves to the first invalid field on submit.

### Checkbox group

- A checkbox group MUST manage the array through `field.value` and `field.onChange`. The `<FieldGroup />` MUST carry `data-slot="checkbox-group"`.

## Submit

- Submission MUST go through `form.handleSubmit(onSubmit)`. MUST NOT read values out of state manually.
- The submit control MUST be disabled while `form.formState.isSubmitting`.

## Arrays

- Dynamic arrays MUST use `useFieldArray`.
- The list key MUST be `field.id` from `useFieldArray`. MUST NOT key on the array index.

## Server errors

- Server-side validation failures MUST be mapped back onto the offending fields with `setError`.
- A toast MAY accompany the field error. MUST NOT make it the only signal.

## React Native wiring

### Stack C

- MUST NOT spread `field` onto a `TextInput`. MUST bind `value={field.value}`, `onChangeText={field.onChange}`, and `onBlur={field.onBlur}`.
- There is no `<form>` element on native. Submit MUST be `onPress={form.handleSubmit(onSubmit)}` on the submit button, and the last input's `onSubmitEditing` MUST call the same handler.

