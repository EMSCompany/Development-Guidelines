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

```tsx
// ✅ Blur until the first submit, then every change
useForm({
  validationLogic: revalidateLogic({ mode: "blur", modeAfterSubmission: "change" }),
  validators: { onDynamic: bugReportSchema },
});
```

```tsx
// ❌ Blur-only: the error stays on screen while the user types the fix
useForm({
  validators: { onBlur: bugReportSchema },
});
```

## Fields

- Every field MUST be rendered through the `form.Field` render prop (the `children` function). MUST NOT manage field values in separate `useState`.
- `isInvalid` MUST be derived as `field.state.meta.isTouched && !field.state.meta.isValid`, then fed into the shared error contract.
- `<FieldError />` MUST receive `field.state.meta.errors`.

```tsx
// ✅ Render prop owns the field; error contract satisfied
<form.Field
  name="title"
  children={(field) => {
    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
    const errorId = `${field.name}-error`;
    return (
      <Field data-invalid={isInvalid}>
        <FieldLabel htmlFor={field.name}>Title</FieldLabel>
        <Input
          id={field.name}
          name={field.name}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(e) => field.handleChange(e.target.value)}
          aria-invalid={isInvalid}
          aria-describedby={isInvalid ? errorId : undefined}
        />
        {isInvalid && (
          <FieldError id={errorId} errors={field.state.meta.errors} />
        )}
      </Field>
    );
  }}
/>
```

```tsx
// ❌ Shadow state outside the form: TanStack Form no longer owns the value
const [title, setTitle] = useState("");
<Input value={title} onChange={(e) => setTitle(e.target.value)} />;
```

## Wiring per control type

### Text controls (Input, Textarea)

- Text controls MUST bind `value={field.state.value}`, `onChange={(e) => field.handleChange(e.target.value)}`, and `onBlur={field.handleBlur}`.

```tsx
// ✅ isInvalid and errorId as in Fields above
<Textarea
  id={field.name}
  name={field.name}
  value={field.state.value}
  onBlur={field.handleBlur}
  onChange={(e) => field.handleChange(e.target.value)}
  aria-invalid={isInvalid}
  aria-describedby={isInvalid ? errorId : undefined}
/>
```

Note: TanStack Form text controls take the value, not a spread. Unlike RHF, there is no `field` object to spread onto the input.

### Value controls (Select, Switch, RadioGroup)

- These MUST bind `field.state.value` and pass only the new value to `field.handleChange` (see [`forms.md`](./forms.md#primitives)).
- A single Select reports `null` when cleared. The handler MUST map `null` to the field's empty value (for example `""`), so the field keeps its declared type.

```tsx
// ✅ Select: items let the trigger show the label; blur on the trigger
// priorities: { label: string; value: string }[]
<Select
  items={priorities}
  name={field.name}
  value={field.state.value}
  onValueChange={(value) => field.handleChange(value ?? "")}
>
  <SelectTrigger
    id={field.name}
    onBlur={field.handleBlur}
    aria-invalid={isInvalid}
    aria-describedby={isInvalid ? errorId : undefined}
  >
    <SelectValue placeholder="Select a priority" />
  </SelectTrigger>
  <SelectContent>
    {priorities.map((item) => (
      <SelectItem key={item.value} value={item.value}>
        {item.label}
      </SelectItem>
    ))}
  </SelectContent>
</Select>
```

```tsx
// ✅ Switch: only the checked value reaches field.handleChange
<Switch
  id={field.name}
  name={field.name}
  checked={field.state.value}
  onCheckedChange={(checked) => field.handleChange(checked)}
  onBlur={field.handleBlur}
  aria-invalid={isInvalid}
  aria-describedby={isInvalid ? errorId : undefined}
/>
```

### Checkbox group

- A checkbox group MUST use `mode="array"` on `form.Field` and the array helpers `field.pushValue` / `field.removeValue`. The `<FieldGroup />` MUST carry `data-slot="checkbox-group"`.

```tsx
// ✅ Array mode with push/remove
<form.Field
  name="tasks"
  mode="array"
  children={(field) => {
    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
    const errorId = `${field.name}-error`;
    return (
      <FieldSet>
        <FieldLegend variant="label">Tasks</FieldLegend>
        <FieldGroup data-slot="checkbox-group">
          {tasks.map((task) => (
            <Field
              key={task.id}
              orientation="horizontal"
              data-invalid={isInvalid}
            >
              <Checkbox
                checked={field.state.value.includes(task.id)}
                onCheckedChange={(checked) => {
                  if (checked) field.pushValue(task.id);
                  else field.removeValue(field.state.value.indexOf(task.id));
                }}
                aria-invalid={isInvalid}
                aria-describedby={isInvalid ? errorId : undefined}
              />
            </Field>
          ))}
        </FieldGroup>
        {isInvalid && (
          <FieldError id={errorId} errors={field.state.meta.errors} />
        )}
      </FieldSet>
    );
  }}
/>
```

## Submit

- The `<form>` `onSubmit` MUST call `e.preventDefault()` then `form.handleSubmit()`. MUST NOT read values out of component state.
- The submit control MUST be disabled while submitting, read from `form.state.isSubmitting` via `form.Subscribe`.

```tsx
// ✅ preventDefault then handleSubmit; submit disabled while in flight
<form
  onSubmit={(e) => {
    e.preventDefault();
    form.handleSubmit();
  }}
>
  {/* fields */}
  <form.Subscribe selector={(s) => s.isSubmitting}>
    {(isSubmitting) => (
      <Button type="submit" disabled={isSubmitting}>
        Submit
      </Button>
    )}
  </form.Subscribe>
</form>
```

```tsx
// ❌ Native submit without preventDefault: the page reloads before the async submit finishes
<form onSubmit={() => form.handleSubmit()}>{/* fields */}</form>
```

Where the request runs:

- A request whose response can carry field errors MUST run in `validators.onSubmitAsync` (see [Server errors](#server-errors)).
- A request whose response cannot carry field errors MAY run in `onSubmit`.
- Both handlers receive the form's input values, not the schema's output. When the schema has defaults, coercion, or transforms, the handler MUST pass the values through `schema.parse(value)` before using them.
- The reset after success MUST use the `formApi` argument: `onSubmit: ({ formApi }) => formApi.reset()`. Referencing `form` inside its own `useForm` call breaks type inference (TS7022).

```tsx
// ✅ No field errors possible here, so the request stays in onSubmit; the schema trims, so parse first
const form = useForm({
  defaultValues: { message: "" },
  validationLogic: revalidateLogic({ mode: "blur", modeAfterSubmission: "change" }),
  validators: { onDynamic: feedbackSchema },
  onSubmit: async ({ value, formApi }) => {
    await sendFeedback(feedbackSchema.parse(value));
    formApi.reset();
  },
});
```

## Arrays

- Dynamic arrays MUST use `mode="array"` and access items by bracket-notation field names (`emails[${index}].address`).
- Add and remove MUST go through `field.pushValue` and `field.removeValue`. MUST NOT splice `field.state.value` directly.

```tsx
// ✅ Nested field by bracket notation; add/remove via helpers
<form.Field
  name="emails"
  mode="array"
  children={(field) => (
    <FieldSet>
      <FieldLegend variant="label">Email Addresses</FieldLegend>
      <FieldGroup>
        {field.state.value.map((_, index) => (
          <form.Field
            key={index}
            name={`emails[${index}].address`}
            children={(sub) => {
              const isInvalid =
                sub.state.meta.isTouched && !sub.state.meta.isValid;
              const errorId = `${sub.name}-error`;
              return (
                <Field data-invalid={isInvalid}>
                  <Input
                    id={sub.name}
                    name={sub.name}
                    value={sub.state.value}
                    onBlur={sub.handleBlur}
                    onChange={(e) => sub.handleChange(e.target.value)}
                    aria-invalid={isInvalid}
                    aria-describedby={isInvalid ? errorId : undefined}
                  />
                  {isInvalid && (
                    <FieldError id={errorId} errors={sub.state.meta.errors} />
                  )}
                </Field>
              );
            }}
          />
        ))}
      </FieldGroup>
      <Button type="button" onClick={() => field.pushValue({ address: "" })}>
        Add Email
      </Button>
    </FieldSet>
  )}
/>
```

- Array items MAY be keyed by index, as [`components.md`](./components.md) allows for TanStack Form arrays. TanStack Form addresses items by positional name (`emails[${index}]`) and has no per-item id like RHF's `field.id`. Removal through `field.removeValue(index)` keeps positions and names aligned.

## Server errors

- Server-side validation failures MUST be surfaced on the offending field, not by toast alone.
- `validators.onSubmitAsync` MUST return them as `{ fields: { <name>: { message } } }`. `<FieldError />` renders nothing for a plain string.

```tsx
// ✅ Server errors land on the field as { message }; onSubmit runs only when the server accepted
const form = useForm({
  defaultValues: { title: "", description: "" },
  validationLogic: revalidateLogic({ mode: "blur", modeAfterSubmission: "change" }),
  validators: {
    onDynamic: bugReportSchema,
    onSubmitAsync: async ({ value }) => {
      const result = await createBugReport(value);
      if (result.ok) return undefined;
      return { fields: { title: { message: result.error } } };
    },
  },
  onSubmit: ({ formApi }) => formApi.reset(),
});
```

```tsx
// ❌ A string in errorMap renders nothing, and the whole errorMap is replaced
form.setFieldMeta("title", (meta) => ({
  ...meta,
  errorMap: { onSubmit: result.error },
}));
```

```tsx
// ❌ Toast only: the field stays visually valid, user cannot see what to fix
if (!result.ok) toast.error(result.error);
```

## React Native wiring

### Stack C

- Text inputs MUST bind `value={field.state.value}`, `onChangeText={field.handleChange}`, and `onBlur={field.handleBlur}`.
- There is no `<form>` element on native. Submit MUST call `form.handleSubmit()` from the submit button's `onPress` and from the last input's `onSubmitEditing`.

```tsx
// ✅ TextInput wiring and submit from the keyboard's return key
<form.Field
  name="email"
  children={(field) => (
    <Input
      value={field.state.value}
      onChangeText={field.handleChange}
      onBlur={field.handleBlur}
      returnKeyType="done"
      onSubmitEditing={() => form.handleSubmit()}
    />
  )}
/>
```

```tsx
// ❌ Web event shape on native: TextInput has no e.target.value
<Input onChange={(e) => field.handleChange(e.target.value)} />
```
