> Auto-generated rules digest; example blocks are stripped. When a rule is ambiguous or you need to see the correct/incorrect pattern, read the full file: ../references/accessibility.md

> Contents: Target and enforcement · CI gate · Semantic HTML · Keyboard · Focus visible · Color and contrast · Text size · Forms · Images and media · ARIA · Motion · WCAG 2.2 criteria · Build UIs that don't suck · Manual checks before PR

# Accessibility

Applies to all three stacks. Read [`conventions.md`](./conventions.md) first. Accessibility is a precedence floor: a rule here overrides any rule elsewhere that would weaken it.

Rules that depend on the DOM (HTML elements, `aria-*` attributes, CSS, `eslint-plugin-jsx-a11y`, axe) bind Stacks A and B. Stack C meets the same target through the rules under its `### Stack C` subheadings.

## Target and enforcement

- WCAG 2.2 AA MUST be met for all user-facing UI. AAA is a MAY.
- Automated checks catch a minority of issues. The manual checklist at the end of this file MUST pass before a PR is opened.

Conformance to WCAG 2.2 AA also satisfies 2.1 AA. The criteria added in 2.2 have their own section below.

The European Accessibility Act has applied to products and services sold in the EU since 28 June 2025. EN 301 549 V4.1.1, the European accessibility standard for ICT, adopts WCAG 2.2.

### Stacks A and B

- `eslint-plugin-jsx-a11y` MUST pass with zero warnings.
- A jsx-a11y rule MUST NOT be disabled inline unless a rule in this file grants a carve-out for the case. Such a disable MUST carry an `EXCEPTION(accessibility)` comment (see [`conventions.md`](./conventions.md)).

### Stack C

WCAG applies to native software as described in WCAG2ICT.

- Accessibility props MUST come from the `accessibility*` family: `accessibilityLabel`, `accessibilityRole`, `accessibilityState`, `accessibilityHint`, and the rest.
- MUST NOT mix `aria-*` / `role` props and `accessibility*` props on one element.

Web ARIA does not map 1:1 onto these props:

| Web | Stack C |
| --- | --- |
| `aria-label` | `accessibilityLabel` |
| `role="heading"` | `accessibilityRole="header"` |
| `aria-checked` / `aria-expanded` / `aria-selected` / `aria-disabled` | `accessibilityState={{ checked, expanded, selected, disabled }}` |
| `aria-hidden` | `accessibilityElementsHidden` (iOS) plus `importantForAccessibility="no-hide-descendants"` (Android) |
| `aria-modal` | `accessibilityViewIsModal` (iOS only) |
| `aria-live` | `accessibilityLiveRegion` (Android only); on iOS, `AccessibilityInfo.announceForAccessibility` |

## CI gate

### Stacks A and B

- Every end-to-end spec MUST run an `@axe-core/playwright` scan with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and `wcag22aa`. Any violation MUST block merge.

### Stack C

jsx-a11y and axe check DOM output, so no automated scanner gates Stack C. The gate is the role and label queries in component tests (see [`testing.md`](./testing.md)) plus the manual checks at the end of this file.

## Semantic HTML

- Native elements MUST be used for their purpose: `<button>`, `<a href>`, `<label>`, `<nav>`, `<main>`, `<ul>` / `<li>`, `<table>`. MUST NOT recreate them with `<div>` / `<span>` plus `role`.
- A clickable thing that navigates MUST be an `<a>`. A clickable thing that acts MUST be a `<button>`.
- MUST NOT use `<div onClick>`.
- Each page MUST have exactly one `<h1>`, and heading levels MUST NOT skip (no `<h2>` straight to `<h4>`).
- Heading level MUST be chosen by document structure, not by visual size. Pick the tag for the outline a screen reader reads; style it to any size with classes. MUST NOT pick `<h3>` because it "looks the right size."
- Each page MUST have one `<main>` landmark; primary navigation MUST be in `<nav>`.

### Stack C

- Every pressable element MUST be a `Pressable` or a registry primitive, and MUST expose an `accessibilityRole`.
- `accessibilityRole="link"` MUST be used only for URLs that leave the app. Actions and in-app navigation take `"button"`.
- Every pressable element MUST define pressed and disabled states.
- A disabled element MUST be exposed as disabled to assistive technology (`accessibilityState={{ disabled: true }}`).
- Each screen MUST set its title through the navigator header. Section titles MUST carry `accessibilityRole="header"`.

## Keyboard

- Every interactive element MUST be reachable and operable by keyboard alone: Tab / Shift+Tab to move, Enter / Space to activate, Escape to dismiss, arrows where the pattern calls for it.
- MUST NOT use a positive `tabIndex`. Only `0` (include in natural order) or `-1` (programmatic focus target) are allowed.
- A custom interactive widget (menu, dialog, combobox, tabs) MUST implement the keyboard pattern from the ARIA Authoring Practices Guide. Prefer a registry primitive that already implements it over hand-rolling.
- Focus MUST be managed for overlays: trap focus while a dialog or menu is open, and return focus to the trigger on close. The registry dialog does this; MUST NOT break it.
- The first focusable element on a page MUST be a visible "skip to content" link.
- An essential action MUST NOT be revealed on hover only. Hover does not exist for keyboard or touch users, so a hover-only control MUST also be reachable by focus or tap (or be persistently visible).

### Stack C

Screen-reader users on native move by swipe, not by Tab.

- Every interactive element MUST be reachable and operable with VoiceOver and TalkBack swipe navigation.
- Related content SHOULD be grouped into one focus stop with `accessible` (for example, a list row's title and subtitle).
- Overlays MUST render through the registry portal or `Modal`.
- A custom overlay MUST set `accessibilityViewIsModal` and MUST move screen-reader focus into itself with `AccessibilityInfo.sendAccessibilityEvent(…, "focus")`.
- Essential actions MUST NOT be reachable only by long-press or swipe.

`accessibilityViewIsModal` works on iOS only. On Android, hide the content behind a custom overlay with `importantForAccessibility="no-hide-descendants"`.

## Focus visible

- A visible focus indicator MUST be present on every focusable element. MUST NOT apply `outline-none` (or remove the ring) without an equally visible replacement.
- The indicator MUST use `:focus-visible` (Tailwind `focus-visible:`), not `:focus`, so it shows for keyboard users without firing on mouse click.

## Color and contrast

- Text contrast MUST be at least 4.5:1, or 3:1 for large text (≥ 24px, or ≥ 19px bold). UI component boundaries and focus indicators MUST be at least 3:1.
- Color MUST NOT be the only means of conveying information. Pair state, error, and required signals with text, an icon, or a pattern.
- Contrast is a property of the theme tokens. MUST NOT introduce ad-hoc colors that break it (see [`code/styling.md`](./code/styling.md)).
- Text placed over an image MUST sit on a scrim, overlay, or solid panel that guarantees the contrast minimum. Image pixels vary, so MUST NOT rely on the photo alone to keep text readable.

## Text size

### Stack C

- Text MUST scale with the system text size. MUST NOT set `allowFontScaling={false}`.
- Fixed chrome (tab bar labels, badges) MAY cap its scaling with `maxFontSizeMultiplier` as a carve-out. Each cap MUST carry an `EXCEPTION(accessibility)` comment.

## Forms

- Every input MUST have a programmatically associated label: `<label htmlFor>` or the registry `<Field>` / `<FieldLabel>`. A placeholder is not a label.
- Errors MUST be associated to the control and announced: `aria-invalid` plus `aria-describedby` pointing at the message element. The full error contract is in [`code/forms.md`](./code/forms.md#error-contract).
- A required field MUST be marked both visually and programmatically (`required` / `aria-required`).
- Related controls (radio or checkbox groups) MUST be grouped in `<fieldset>` with a `<legend>`.

### Stack C

- Every `TextInput` MUST have a visible label and MUST set `accessibilityLabel` to the label text.
- A placeholder MUST NOT be the only label.
- Errors MUST follow the Stack C error contract in [`code/forms.md`](./code/forms.md#error-contract): the message renders next to its control, and the first error is announced on a failed submit.
- A required field MUST show a visible marker and MUST include "required" in its accessible label.
- Radio options MUST sit in a container with `accessibilityRole="radiogroup"` and an `accessibilityLabel`.

## Images and media

- Informative images MUST have descriptive `alt`. Decorative images MUST have `alt=""` (or be CSS backgrounds).
- MUST NOT omit the `alt` attribute. Format rules are in [`performance.md`](./performance.md).
- An icon-only button MUST have an accessible name via `aria-label` or visually-hidden text. MUST NOT rely on the icon alone.
- Meaningful video or audio MUST provide captions or a transcript.

### Stack C

- Informative images MUST set `accessible` and an `accessibilityLabel`.
- Decorative images MUST be hidden from assistive technology.
- An icon-only `Pressable` MUST set `accessibilityLabel`.

## ARIA

- ARIA MUST be used only when no native element or semantic markup provides the behavior. First rule of ARIA: do not use ARIA.
- An element MUST NOT carry a `role` that contradicts its native role, and MUST NOT set `aria-*` that the native element already conveys.
- A dynamic status update that does not move focus MUST be exposed through an appropriate `aria-live` region.

### Stack C

- Custom widgets MUST come from the registry and MUST expose their role and state through `accessibilityRole` and `accessibilityState`.
- A status change that does not move focus MUST be announced with `AccessibilityInfo.announceForAccessibility`.

`accessibilityLiveRegion` works on Android only, so it does not replace the announcement.

## Motion

- Non-essential animation MUST respect `prefers-reduced-motion`. Reduce or remove motion when the user requests it (Tailwind `motion-reduce:` / `motion-safe:`).
- Content MUST NOT flash more than three times per second.

### Stack C

- Non-essential animation MUST respect the OS Reduce Motion setting. Read it with `AccessibilityInfo.isReduceMotionEnabled()` and the `reduceMotionChanged` event, or the animation library's equivalent.

## WCAG 2.2 criteria

- A focused element MUST NOT be entirely hidden by author-created content such as sticky headers, footers, or toasts (2.4.11).
- Any action that uses dragging MUST also work with a single pointer and no dragging, for example buttons to reorder (2.5.7).
- Pointer targets MUST be at least 24×24 CSS px, or be spaced so that a 24 px circle centered on each target doesn't overlap another target (2.5.8).
- Help mechanisms repeated across pages (contact details, chat, help link) MUST appear in the same relative order on each page (3.2.6).
- Information the user already entered in the same process MUST be auto-populated or available to select, not typed again (3.3.7).
- Authentication MUST NOT require a cognitive function test, such as recalling a password or solving a puzzle, unless an alternative exists. Password and code fields MUST allow paste and password-manager autofill (3.3.8).

### Stack C

- Touch targets SHOULD be at least 44×44 pt on iOS and 48×48 dp on Android.
- A touch target MUST NOT be smaller than 28×28 pt (dp on Android). `hitSlop` MAY extend the touch area to reach the size.

## Build UIs that don't suck

Craft defaults adapted from Adam Wathan's "Refactoring UI". These raise baseline quality. Most are SHOULD; the two that are objectively checkable in review are MUST.

- Every interactive element MUST define hover, focus, active, and disabled states. A control with only a default state is incomplete.
- Every data view MUST design its empty state, not just its populated state (see [`code/components.md`](./code/components.md)).
- Hierarchy SHOULD come from de-emphasis, not only emphasis. Limit how much shouts; lower the weight and color of secondary content instead of enlarging the primary.
- A label SHOULD NOT compete with its value. Rank them with size, weight, and color so the value reads first.
- Layouts SHOULD start with generous whitespace and tighten from there, rather than cramming and adding space later.
- Meaningful text SHOULD NOT rely on light-gray-on-white. Keep real contrast (see Color and contrast).

## Manual checks before PR

Run these on the changed UI. They MUST pass before the PR is opened.

### Stacks A and B

- [ ] Tab through the whole change: order is logical, focus is always visible, nothing is reachable-but-dead or unreachable.
- [ ] Operate every control with the keyboard only, no mouse.
- [ ] Run one screen reader smoke pass (VoiceOver, NVDA, or equivalent) over new interactive UI.
- [ ] Zoom to 200%: no loss of content or function, and no horizontal scroll for body text.
- [ ] Verify the change under `prefers-reduced-motion` and in dark mode.

### Stack C

- [ ] Run a VoiceOver pass on a physical iPhone: every element is reachable by swipe and announced with its role, label, and state.
- [ ] Run a TalkBack pass on Android with the same checks.
- [ ] Set the largest system text size: no clipped or overlapping content.
- [ ] Turn Reduce Motion on: non-essential animation is reduced or removed.
- [ ] Check the change in dark mode.
