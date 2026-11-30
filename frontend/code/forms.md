# Forms

Applies to all three stacks; Stack C differences are under `### Stack C` subheadings. Read [`../conventions.md`](../conventions.md) first. This file holds the rules common to every form. Library-specific wiring lives in the two guides:

- [`forms-react-hook-form.md`](./forms-react-hook-form.md)
- [`forms-tanstack-form.md`](./forms-tanstack-form.md)

## Library selection

The team is mid-transition between two form libraries. The rule is per project, not per form.

- An existing project already on React Hook Form MUST stay on React Hook Form. Follow [`forms-react-hook-form.md`](./forms-react-hook-form.md).
- A new project MUST adopt TanStack Form. Follow [`forms-tanstack-form.md`](./forms-tanstack-form.md).
- MUST NOT mix both libraries in one project. MUST NOT use Formik, or build forms from raw `useState`.

Everything below applies regardless of library.

## Validation and types

- Every form MUST validate with Zod. MUST NOT validate with ad-hoc conditionals or a second validation library.
- Form value types MUST derive from the schema: `z.infer`, or `z.input` / `z.output` when they differ (defaults, coercion, transforms). MUST NOT hand-write a parallel form interface.
- The schema MUST be the single source for both shape and messages.

```ts
// ✅ Schema is the source; the type is derived
const bugReportSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters."),
  description: z
    .string()
    .min(20, "Description must be at least 20 characters."),
});
type BugReportValues = z.infer<typeof bugReportSchema>;
```

```ts
// ❌ Hand-written type drifts from the schema
type BugReportValues = { title: string; description: string };
const bugReportSchema = z.object({
  title: z.string(),
  description: z.string(),
});
```

## Schema naming

- A form schema MUST be named `xSchema` and its derived type `XValues`.

```
✅ bugReportSchema      ->  type BugReportValues
✅ createOrderSchema    ->  type CreateOrderValues
❌ formSchema           ->  type FormData
❌ bugReportValidator   ->  type IBugReport
```

## Primitives

- Forms MUST be built from the registry `<Field />` family (`Field`, `FieldLabel`, `FieldTitle`, `FieldDescription`, `FieldError`, `FieldSet`, `FieldLegend`, `FieldGroup`, `FieldContent`, `FieldSeparator`). MUST NOT hand-roll label, description, or error markup.
- MUST NOT use the legacy shadcn form pattern: `<Form />`, `<FormField />`, `<FormItem />`, `<FormControl />`, `<FormMessage />`.

```tsx
// ❌ Legacy pattern, not part of our registry
<FormField
  control={form.control}
  name="title"
  render={({ field }) => (
    <FormItem>
      <FormControl>
        <Input {...field} />
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

### Stacks A and B

The registry controls are built on Base UI (see [`styling.md`](./styling.md#registry-first)). Their change handlers (`onValueChange`, `onCheckedChange`) receive two arguments: the new value and an `eventDetails` object.

- A control's change handler MUST forward only the value to the form library. MUST NOT pass the library's handler to the control directly.

```tsx
// ✅ Only the value reaches the form library (RHF shown; TanStack calls field.handleChange)
<Switch
  checked={field.value}
  onCheckedChange={(checked) => field.onChange(checked)}
/>
```

```tsx
// ❌ The form library's handler also receives Base UI's eventDetails
<Switch checked={field.value} onCheckedChange={field.onChange} />
```

### Stack C

- Stack C MUST provide a team-owned compound `Field` family (`Field`, `FieldLabel`, `FieldDescription`, `FieldError`, plus group parts as needed) in `shared/components/ui/field.tsx`, following the compound rules in [`components.md`](./components.md). MUST NOT hand-roll label or error markup elsewhere.

## Error contract

A field in an invalid state MUST express it in all four places. Missing any one is a defect. The accessibility side of this contract is owned by [`../accessibility.md`](../accessibility.md).

1. `data-invalid` on the `<Field />`.
2. `aria-invalid` on the control (`<Input />`, `<SelectTrigger />`, `<Checkbox />`, etc.).
3. `aria-describedby` on the control, pointing at the `<FieldError />` element's `id`.
4. `<FieldError />` rendered with the field's errors and that `id`.

The examples derive the error element's id from the field name: `` `${field.name}-error` ``, called `errorId` in the library guides.

```tsx
// ✅ All four present (RHF shown; TanStack derives isInvalid differently, same contract)
<Field data-invalid={fieldState.invalid}>
  <FieldLabel htmlFor={field.name}>Email</FieldLabel>
  <Input
    {...field}
    id={field.name}
    aria-invalid={fieldState.invalid}
    aria-describedby={fieldState.invalid ? `${field.name}-error` : undefined}
  />
  {fieldState.invalid && (
    <FieldError id={`${field.name}-error`} errors={[fieldState.error]} />
  )}
</Field>
```

```tsx
// ❌ Visual error only; no data-invalid, aria-invalid, or aria-describedby, so assistive tech sees nothing
<Field>
  <FieldLabel htmlFor={field.name}>Email</FieldLabel>
  <Input {...field} id={field.name} />
  {fieldState.invalid && <span className="text-destructive">Invalid</span>}
</Field>
```

### Stack C

Native views have no DOM attributes. An invalid field MUST instead:

1. mark the `Field` invalid through its context, so the label and control style themselves;
2. render `FieldError` with the schema message;
3. on a failed submit, announce the first error with `AccessibilityInfo.announceForAccessibility`.

## Messages

- Validation messages MUST live in the Zod schema. MUST NOT duplicate or rewrite a message in JSX.

With i18n, the schema message is a translation key, translated at render time (see [`i18n.md`](./i18n.md)).

```ts
// ✅ Message defined once, in the schema
const bugReportSchema = z.object({
  title: z.string().min(5, "Title must be at least 5 characters."),
});
```

```tsx
// ❌ Message duplicated in markup; the two will diverge
<>
  {fieldState.invalid && (
    <FieldError>Title must be at least 5 characters.</FieldError>
  )}
</>
```

## Default values

- `defaultValues` MUST be provided for every field. A field MUST NOT switch between controlled and uncontrolled across its lifecycle.

```ts
// ✅ Every field has an initial value
useForm({ defaultValues: { title: "", description: "", priority: "medium" } });
```

```ts
// ❌ Missing fields start uncontrolled, then become controlled on first keystroke
useForm({ defaultValues: { title: "" } }); // description and priority absent
```

## Grouping

- Checkbox groups and radio groups MUST be wrapped in `<FieldSet>` with a `<FieldLegend>`. A single checkbox/switch does not need a fieldset.

```tsx
// ✅ Grouped controls get a fieldset and legend
<FieldSet>
  <FieldLegend>Plan</FieldLegend>
  <RadioGroup>{/* items */}</RadioGroup>
</FieldSet>
```

## Keyboard and focus order

### Stack C

Expo apps draw edge to edge, so the window does not resize when the keyboard opens. The screen has to keep the focused input in view itself.

- A focused input MUST stay visible above the on-screen keyboard.
- Each input in a multi-field form MUST set `returnKeyType`.
- Every input except the last MUST move focus to the next input from `onSubmitEditing`.
- The last input's `onSubmitEditing` MUST submit the form (wiring in your library guide).
- Credential fields MUST set `autoComplete`, and MUST allow paste and password-manager autofill (WCAG 3.3.8).

```tsx
// ✅ Return moves focus forward, the last input submits, credentials autofill
<>
  <Input
    autoComplete="email"
    keyboardType="email-address"
    returnKeyType="next"
    onSubmitEditing={() => passwordRef.current?.focus()}
  />
  <Input
    ref={passwordRef}
    autoComplete="current-password"
    secureTextEntry
    returnKeyType="done"
    onSubmitEditing={handleSubmit}
  />
</>
```

## Client and server validation

The form schema lives in the owning domain's `schema.ts` on every stack (see [`state-and-data.md`](./state-and-data.md)). Who validates on the server depends on the stack.

### Stack A

- The same Zod schema MUST validate on the client (form) and on the server (Server Action or Route Handler). MUST NOT duplicate the validation logic.
- The schema MUST be imported by both sides from the domain layer (see [`../security.md`](../security.md)).

```ts
// ✅ One schema, both sides
// domains/bug-report/schema.ts
export const bugReportSchema = z.object({
  /* ... */
});
export type BugReportValues = z.infer<typeof bugReportSchema>;

// client: useForm resolver / validators
// server: bugReportSchema.parse(input)
```

### Stacks B and C

These stacks talk to a backend the frontend does not own. Client validation is for user feedback only: the backend validates every request independently, and its rejections land on the offending fields (see the Server errors section of your library guide).

- The form schema MUST mirror the API's request contract (shape and constraints).

## Reset

- After a successful submit, the form MUST call `form.reset()` (to cleared or to the persisted values). MUST NOT leave a submitted form showing stale dirty state.
