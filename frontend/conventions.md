# Conventions

How to read and apply every standard in this repository. Read this file before any other.

## RFC 2119 keywords

These standards use five keywords, per [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119). They are always uppercase. When you see one, it carries the meaning below and nothing softer.

| Keyword        | Meaning                                                               | Enforcement                                           |
| -------------- | --------------------------------------------------------------------- | ----------------------------------------------------- |
| **MUST**       | Absolute requirement. Non-negotiable.                                 | Blocks merge. Reviewers reject.                       |
| **MUST NOT**   | Absolute prohibition.                                                 | Blocks merge. Reviewers reject.                       |
| **SHOULD**     | Strong default. Deviate only with a stated, reviewer-accepted reason. | Reviewer may block. Requires justification in the PR. |
| **SHOULD NOT** | Strong discouragement. Same bar as SHOULD to override.                | Reviewer may block. Requires justification in the PR. |
| **MAY**        | Permitted. No preference either way.                                  | Never blocks.                                         |

A line with no keyword is context or explanation, not a rule. Only keyworded lines are enforceable.

## One line, one rule

Every rule is a single statement. Where a wrong version looks similar to a right version, the rule is followed by a `✅` / `❌` example. Where the rule is unambiguous in words, there is no example. Absence of an example does not weaken the rule.

Examples are illustrative fragments. They may leave out imports, types, and surrounding code, and they are not meant to compile on their own. They still use real APIs the standard way and follow every rule in these standards, with one exception: they show user-facing text as literal strings for readability. Real code follows [`code/i18n.md`](./code/i18n.md).

## When stacks differ

Three production stacks exist:

- **Stack A**: Next.js 16 (App Router) + TypeScript
- **Stack B**: React + Vite + TanStack Router + TypeScript, as a client-side SPA or server-rendered with TanStack Start
- **Stack C**: React Native + Expo + TypeScript + TanStack Query (mobile)

Rules apply to every stack unless a file states otherwise under an explicit stack subheading. When a file has `### Stack A` / `### Stack B` / `### Stack C` subheadings for a topic, apply only the one matching the repository you are in. Tailwind and the component registry apply to all three stacks: on Stack C through NativeWind and the native registry, with the differences under `### Stack C` subheadings in [`code/styling.md`](./code/styling.md) and [`code/components.md`](./code/components.md). Cross-platform tooling (TypeScript, Zod, Zustand, Jotai, TanStack Query, ESLint, Prettier, testing) is governed identically across all three stacks unless stated. Rules that only make sense in a browser DOM (semantic HTML, CSS files, DOM attributes) do not bind Stack C; their intent (accessibility, consistent styling) still does.

## Precedence when rules conflict

When two rules appear to conflict, resolve in this order. Higher wins.

1. **Security and accessibility.** A rule in `security.md` or `accessibility.md` overrides any rule elsewhere that would weaken it. These are floors, not trade-offs.
2. **Stack-specific over general.** A rule under a `### Stack A`, `### Stack B`, or `### Stack C` subheading overrides a general rule on the same topic for that stack.
3. **More specific file over README.** Topic files override anything implied by `README.md`.
4. **Explicit keyword over silence.** A keyworded rule overrides a reader's assumption about unstated cases.

If a real conflict survives this order, treat it as a defect in the standards. MUST open an issue and MUST NOT guess. Resolve the conflict in the standards before merging code that depends on the resolution.

## Exceptions

Standards meet most cases, not all. There are three cases, and each has one fixed comment shape so it stays greppable.

- **SHOULD deviation:** a SHOULD or SHOULD NOT that you deviate from, with a reason.
- **Carve-out:** a case that a MUST rule itself allows (for example, raw `<img>` for an inline data URI in [`performance.md`](./performance.md)). Using a carve-out is compliance, not a deviation.
- **MUST deviation with no carve-out:** not allowed.

Exception comments MUST follow one of these two shapes:

```
// SHOULD-EXCEPTION(<file-or-topic>): <reason>. Approved by @<reviewer> in PR #<n>.
// EXCEPTION(<file-or-topic>): <which carve-out applies and why>. PR #<n>.
```

A rule that accumulates many exceptions is a signal the rule is wrong. Open an issue to revise it.

### Deviating from a SHOULD

- To deviate from a SHOULD or SHOULD NOT, you MUST state the reason inline at the deviation in the `SHOULD-EXCEPTION` shape.
- The reviewer MUST accept the reason in the PR.

```tsx
// ✅ Deviation from a SHOULD, justified at the point of deviation
// SHOULD-EXCEPTION(state-and-data): whole-store read is intentional here;
// this devtools panel renders every slice. Approved by @reviewer in PR #214.
const everything = useStore();
```

```tsx
// ❌ Silent deviation with no reason and no reviewer sign-off
const everything = useStore();
```

### Using a carve-out a MUST grants

- When the rule that grants a carve-out asks for an exception comment, code that uses it MUST mark it at the point of use in the `EXCEPTION` shape, naming the carve-out.
- Structural carve-outs the rule states plainly (framework file conventions, index keys on a static list) need no comment.
- The reviewer MUST check that the named carve-out applies. No separate approval is needed.

```tsx
// ✅ performance.md allows raw <img> for an inline data URI
function TotpQrCode({ dataUri, label }: TotpQrCodeProps) {
  // EXCEPTION(performance): inline data URI carve-out; the QR code is generated on the client. PR #322.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={dataUri} alt={label} width={160} height={160} />;
}
```

```tsx
// ❌ The localStorage token ban grants no carve-out, so an EXCEPTION comment does not make this compliant
// EXCEPTION(security): simpler than cookies for this screen. PR #330.
localStorage.setItem("token", token);
```

### Deviating from a MUST

- A MUST or MUST NOT without a carve-out MUST NOT be waived in a PR, with or without an exception comment.
- To change such a rule, you MUST open an issue proposing a change to the rule itself. Either the rule changes for everyone, or the code complies.

### Inline lint disables

- MUST NOT disable a lint rule inline when the rule enforces a MUST, unless that MUST grants a carve-out for the case.
- Such a disable MUST carry an `EXCEPTION(...)` comment. The mechanics (single line, named rule) are in [`tooling/lint-format.md`](./tooling/lint-format.md).

Disabling a lint rule that enforces a SHOULD is a SHOULD deviation and follows [Deviating from a SHOULD](#deviating-from-a-should).

## Definition of done

A change is done only when all of the following hold. A reviewer MUST NOT approve a PR that fails any item.

- [ ] Code complies with every MUST and MUST NOT in the files relevant to the change.
- [ ] Every SHOULD deviation carries an inline justification accepted by the reviewer.
- [ ] Every carve-out whose rule asks for an exception comment is marked with `EXCEPTION(...)`.
- [ ] Lint and format pass with zero warnings (see [`tooling/lint-format.md`](./tooling/lint-format.md)).
- [ ] Type check passes with no new errors and no new `// @ts-expect-error` without a linked issue.
- [ ] Tests required by [`testing.md`](./testing.md) exist and pass in CI.
- [ ] CI gates for performance, accessibility, and security pass (see those files).
- [ ] User-facing changes meet the loading, empty, and error state requirements in [`code/components.md`](./code/components.md).

## Glossary

| Term             | Meaning in these standards                                                         |
| ---------------- | ---------------------------------------------------------------------------------- |
| **Stack A**      | The Next.js 16 App Router application.                                             |
| **Stack B**      | The Vite + React + TanStack Router application, as an SPA or on TanStack Start.    |
| **Stack C**      | The React Native + Expo mobile application.                                        |
| **Registry**     | The custom component registry built on shadcn/ui with Base UI primitives (Stacks A and B). The source of UI primitives. |
| **Boundary**     | A point where untrusted data enters the app (network, form, URL, storage, file).   |
| **Server state** | Data owned by the server and cached on the client (TanStack Query, fetch cache).   |
| **Client state** | UI state owned entirely by the client (Zustand, Jotai).                            |
| **Feature**      | A user-facing slice of functionality, the unit of the view-layer folder structure. |
| **Domain**       | A data concept (User, Order), the unit of the data-layer folder structure.         |
| **CI gate**      | An automated check that blocks merge on failure.                                   |
