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

```tsx
// ❌ One generic pins input and output together; wrong once the schema transforms
const form = useForm<BugReportValues>({
  resolver: zodResolver(bugReportSchema),
});
```

## Validation mode

- `mode` MUST default to `onTouched`.
- `onChange` MAY be used only for a field that needs live feedback (a strength meter, an availability check). MUST NOT set `mode: "onChange"` form-wide to mask a validation gap.

```tsx
// ✅ Default for the form
useForm({ resolver: zodResolver(schema), mode: "onTouched" });
```

```tsx
// ❌ onChange everywhere: validates on every keystroke before the user has finished
useForm({ resolver: zodResolver(schema), mode: "onChange" });
```

## Controller

- Every registry-bound control MUST be wrapped in `<Controller />`. MUST NOT call `register` on registry primitives: one wiring pattern covers every control, and `fieldState` feeds the error contract.
- The invalid state MUST come from `fieldState.invalid` and feed the shared error contract (see [`forms.md`](./forms.md)).

```tsx
// ✅ Controller drives the field; error contract satisfied
<Controller
  name="title"
  control={form.control}
  render={({ field, fieldState }) => {
    const errorId = `${field.name}-error`;
    return (
      <Field data-invalid={fieldState.invalid}>
        <FieldLabel htmlFor={field.name}>Title</FieldLabel>
        <Input
          {...field}
          id={field.name}
          aria-invalid={fieldState.invalid}
          aria-describedby={fieldState.invalid ? errorId : undefined}
        />
        {fieldState.invalid && (
          <FieldError id={errorId} errors={[fieldState.error]} />
        )}
      </Field>
    );
  }}
/>
```

```tsx
// ❌ register: a second wiring pattern, and no fieldState for the error contract
<Input {...form.register("title")} />
```

## Wiring per control type

The control determines how `field` connects. Two patterns only.

### Spread `field` (Input, Textarea)

- Text controls MUST spread `field` directly.

```tsx
// ✅ errorId as in Controller above
<Textarea
  {...field}
  id={field.name}
  aria-invalid={fieldState.invalid}
  aria-describedby={fieldState.invalid ? errorId : undefined}
/>
```

### `value` + `onChange` (Select, Checkbox, Switch, RadioGroup)

- Non-text controls MUST bind `field.value` and pass only the new value to `field.onChange`, as in `onValueChange={(value) => field.onChange(value)}` (see [`forms.md`](./forms.md#primitives)). MUST NOT spread `field` onto them; they do not take a native `onChange` event.
- Non-text controls MUST also bind `onBlur={field.onBlur}` on their focusable element (the `SelectTrigger` for a Select). `onTouched` validation starts on the first blur, so without it these controls are never validated before submit.
- Non-text controls SHOULD bind `ref={field.ref}` on the focusable element, so focus moves to the first invalid field on submit.

```tsx
// ✅ Select: items let the trigger show the label; blur and ref on the trigger
// priorities: { label: string; value: string }[]
<Select
  items={priorities}
  name={field.name}
  value={field.value}
  onValueChange={(value) => field.onChange(value)}
>
  <SelectTrigger
    id={field.name}
    ref={field.ref}
    onBlur={field.onBlur}
    aria-invalid={fieldState.invalid}
    aria-describedby={fieldState.invalid ? errorId : undefined}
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
// ✅ Switch: only the checked value reaches field.onChange
<Switch
  id={field.name}
  ref={field.ref}
  checked={field.value}
  onCheckedChange={(checked) => field.onChange(checked)}
  onBlur={field.onBlur}
  aria-invalid={fieldState.invalid}
  aria-describedby={fieldState.invalid ? errorId : undefined}
/>
```

```tsx
// ❌ Spreading field onto a Select: onChange signature mismatch, value never updates
<Select {...field} />
```

### Checkbox group

- A checkbox group MUST manage the array through `field.value` and `field.onChange`. The `<FieldGroup />` MUST carry `data-slot="checkbox-group"`.

```tsx
// ✅ Add/remove against the array
<Checkbox
  checked={field.value.includes(task.id)}
  onCheckedChange={(checked) =>
    field.onChange(
      checked
        ? [...field.value, task.id]
        : field.value.filter((v) => v !== task.id),
    )
  }
  onBlur={field.onBlur}
  aria-invalid={fieldState.invalid}
  aria-describedby={fieldState.invalid ? errorId : undefined}
/>
```

## Submit

- Submission MUST go through `form.handleSubmit(onSubmit)`. MUST NOT read values out of state manually.
- The submit control MUST be disabled while `form.formState.isSubmitting`.

```tsx
// ✅
<form onSubmit={form.handleSubmit(onSubmit)}>
  {/* fields */}
  <Button type="submit" disabled={form.formState.isSubmitting}>
    Submit
  </Button>
</form>
```

```tsx
// ❌ Hand-assembled payload bypasses validation and the resolver
<Button onClick={() => save({ title, description })}>Submit</Button>
```

## Arrays

- Dynamic arrays MUST use `useFieldArray`.
- The list key MUST be `field.id` from `useFieldArray`. MUST NOT key on the array index.

```tsx
// ✅ Key on the stable field id
const { fields, append, remove } = useFieldArray({
  control: form.control,
  name: "emails",
});

<FieldGroup>
  {fields.map((field, index) => (
    <Controller
      key={field.id}
      name={`emails.${index}.address`}
      control={form.control}
      render={({ field: f, fieldState }) => {
        const errorId = `${f.name}-error`;
        return (
          <Field data-invalid={fieldState.invalid}>
            <Input
              {...f}
              id={f.name}
              aria-invalid={fieldState.invalid}
              aria-describedby={fieldState.invalid ? errorId : undefined}
            />
            {fieldState.invalid && (
              <FieldError id={errorId} errors={[fieldState.error]} />
            )}
          </Field>
        );
      }}
    />
  ))}
</FieldGroup>;
```

```tsx
// ❌ Index key: removing an item misattributes state to the wrong row
<FieldGroup>
  {fields.map((field, index) => (
    <Controller key={index} name={`emails.${index}.address`} /* ... */ />
  ))}
</FieldGroup>
```

## Server errors

- Server-side validation failures MUST be mapped back onto the offending fields with `setError`.
- A toast MAY accompany the field error. MUST NOT make it the only signal.

```tsx
// ✅ Field-level server error lands on the field
async function onSubmit(values: BugReportValues) {
  const result = await createBugReport(values);
  if (!result.ok) {
    form.setError("title", { message: result.error });
    return;
  }
  form.reset();
}
```

```tsx
// ❌ Toast only: the field stays visually valid, user cannot see what to fix
if (!result.ok) toast.error(result.error);
```

## React Native wiring

### Stack C

- MUST NOT spread `field` onto a `TextInput`. MUST bind `value={field.value}`, `onChangeText={field.onChange}`, and `onBlur={field.onBlur}`.
- There is no `<form>` element on native. Submit MUST be `onPress={form.handleSubmit(onSubmit)}` on the submit button, and the last input's `onSubmitEditing` MUST call the same handler.

```tsx
// ✅ TextInput wiring through Controller
<Controller
  name="email"
  control={form.control}
  render={({ field }) => (
    <Input
      value={field.value}
      onChangeText={field.onChange}
      onBlur={field.onBlur}
      returnKeyType="done"
      onSubmitEditing={form.handleSubmit(onSubmit)}
    />
  )}
/>
```

```tsx
// ❌ Web spread on native: onChange receives a native event, not the text
<Input {...field} />
```
