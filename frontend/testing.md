# Testing

Applies to all three stacks. Read [`conventions.md`](./conventions.md) first. The runner and libraries differ per stack: see [Runner and libraries](#runner-and-libraries) and [Stack notes](#stack-notes).

Tests have two jobs:
- They protect the critical parts of the app from regressions.
- They are the safety harness for everyone who changes the code, including AI agents. After a change, running the tests says reliably whether something broke.

A test earns its place by failing when a behavior that matters breaks. Coverage percentage is not a goal: a high number built from shallow tests protects less than a lower number built from tests that catch real regressions. Most of the app does not need tests. The parts that do, need good ones.

## Critical flows

A critical flow is a user flow whose breakage would block users, lose or corrupt their data, cost money, expose data, or break a legal obligation.

- Every project MUST keep the list of its critical flows in `e2e/critical-flows.md`.
- A flow MUST be on the list if it does any of the following:
  - signs the user in or out, or keeps the session valid (refresh, expiry, protected routes);
  - is the primary task or revenue path of the app;
  - moves money, or creates, changes, or deletes user data irreversibly;
  - is gated by a permission or role;
  - records consent or another legal obligation (terms, privacy, data export or deletion);
  - would be treated as a production incident if it broke.
- The list SHOULD stay small (roughly 5–10 flows). If everything is critical, nothing is.
- Each critical flow MUST have:
  - one end-to-end happy-path test (see [End-to-end](#end-to-end));
  - integration tests for its failure paths: invalid input, server errors (4xx and 5xx), empty results, and permission denied (and offline on Stack C).
- A PR that changes a critical flow MUST update that flow's tests in the same PR.
- A PR that adds a critical flow MUST add it to the list.

## What MUST be tested

Beyond the critical flows:

- Exported utilities and pure functions that contain branching, parsing, or arithmetic.
- Hooks that contain logic: state transitions, derived data, debouncing, edge cases.
- Zod schemas with refinements, transforms, or non-obvious constraints (see [`code/forms.md`](./code/forms.md)).
- Form validation behavior: invalid input produces the right error in the right place.
- Components with conditional logic, including the required loading, empty, and error states from [`code/components.md`](./code/components.md).
- Anything that touches money, authentication, permissions, or irreversible data changes.
- Every bug fix: a regression test that fails without the fix.

## What MUST NOT be tested

- Third-party internals. Do not test that TanStack Query caches or that Zod validates an email.
- Trivial renders. A "renders without crashing" test proves nothing.
- Styling: class names, Tailwind output, cva variant strings. Visual concerns belong in Storybook or a device review.
- Static content, type-only modules, generated code, barrel files.
- Registry primitives from inside feature code. The registry has its own stories and tests.

```tsx
// ❌ Trivial render test — no behavior, no value
it("renders", () => {
  render(<UserCard user={mockUser} />);
});

// ❌ Testing the library, not our code
it("caches the query", async () => { ... });
```

```tsx
// ✅ Tests behavior that can regress
it("shows the empty state when the user has no orders", () => {
  render(<OrderList orders={[]} />);
  expect(screen.getByText(/no orders yet/i)).toBeInTheDocument();
});
```

## Writing tests from expected behavior

A test derived from the current implementation confirms whatever the code does today, including its bugs. This is the most common failure of AI-written tests: they pass, and they would still pass if the behavior were wrong.

- Expected values MUST come from the requirement: the ticket, the design, the domain rule, or the API contract. MUST NOT derive them by running the code and copying its output into the assertion.
- A new test MUST be seen failing for the right reason before it is trusted. Write it before the fix or feature, or break the behavior temporarily and confirm the test fails.
- A bug-fix PR MUST include a test that fails on the code before the fix and passes after it.
- Assertions MUST check observable behavior: rendered output, returned values, requests sent, navigation. MUST NOT assert on implementation details such as internal state, private functions, or call counts on internals.
- A test's expected value MUST NOT be changed unless the requirement changed. When it changes, the PR description MUST name the requirement change.
- MUST NOT delete, skip, or loosen a failing test to get CI green. Flaky tests follow [Flaky tests](#flaky-tests).

```ts
// ❌ Expected object copied from the current output: still passes if the discount rule is wrong
it("applies the discount", () => {
  expect(applyDiscount(cartWith({ subtotal: 95 }))).toEqual({ total: 85.5, discount: 9.5 });
});
```

```ts
// ✅ Expected value comes from the rule "orders over 50 get 10% off the subtotal"
it("takes 10% off the subtotal when it is over 50", () => {
  expect(applyDiscount(cartWith({ subtotal: 95 })).total).toBe(95 * 0.9);
});

it("charges the full subtotal at exactly 50", () => {
  expect(applyDiscount(cartWith({ subtotal: 50 })).total).toBe(50);
});
```

### Reviewing AI-written tests

- AI-written or AI-modified tests MUST get the same line-by-line human review as production code. A green run is not evidence that a test is correct.
- For each AI-written test, the reviewer MUST confirm all of the following:
  - the test name states a behavior from the requirement;
  - each expected value traces to that requirement, not to the current code;
  - the test would fail if that behavior broke;
  - it does not mock the unit under test or assert on internals.
- A PR that adds AI-written tests SHOULD say so in its description.

## Tests as the agent harness

Developers and AI agents rely on the suite to tell them, quickly and reliably, whether a change broke something. A suite that is slow, flaky, or hard to run gets skipped, and then it protects nothing.

- The whole unit and integration suite MUST run with one command (the `test` script in `package.json`). It MUST work from a fresh clone after install, with no running servers, network access, or secrets.
- That command MUST be named in the repository's README and agent instructions (`AGENTS.md` / `CLAUDE.md`).
- A single test file MUST be runnable on its own by path, so an agent can re-run only what it touched.
- The command MUST exit non-zero on any failure, and MUST NOT start an interactive or watch mode when run in CI or by an agent.
- The unit and integration suite SHOULD finish within 2 minutes on a developer machine.
- A single test SHOULD finish within 1 second. A slower test is a candidate to speed up or to move to end-to-end.
- End-to-end tests are not part of the one command. They have their own script.
- Tests MUST be deterministic:
  - No real network. An unhandled request MUST fail the test (configure MSW to error on unhandled requests).
  - Time, timezone, locale, and randomness MUST be fixed in the test setup.
  - MUST NOT wait with fixed sleeps. Wait for the condition instead (`findBy*`, `waitFor`, auto-waiting assertions).
  - Every test MUST pass in isolation and in any order, with no shared mutable state.
- Failure messages MUST say what broke. Use specific matchers (`toHaveTextContent`, `toEqual` on the expected value, `toHaveBeenCalledWith`) rather than `toBe(true)` on a computed boolean.

```ts
// ❌ Failure message says only "expected false to be true"
expect(screen.queryByText(/saved/i) !== null).toBe(true);
```

```ts
// ✅ Failure message shows what was expected and what rendered
expect(await screen.findByRole("status")).toHaveTextContent(/saved/i);
```

## Runner and libraries

- Components MUST be tested with Testing Library: React Testing Library on Stacks A and B, React Native Testing Library on Stack C.
- MUST NOT use shallow rendering or snapshot tests as the primary assertion.
- MUST query by accessible role, label, or text first (`getByRole`, `getByLabelText`). `data-testid` is a last resort for elements with no accessible handle, and its use SHOULD be justified in the test.
- SHOULD use `userEvent` over `fireEvent` for interactions.

Accessible queries double as an accessibility check: if `getByRole` can't find your button, neither can a screen reader (see [`accessibility.md`](./accessibility.md)).

### Stacks A and B

- Vitest is the only unit/integration runner. MUST NOT introduce Jest or any other runner.
- A repository with several packages or test environments MUST define them with `test.projects` in the root Vitest config. MUST NOT use the `workspace` option, deprecated since Vitest 3.2.

### Stack C

- Jest with the `jest-expo` preset is the only unit/integration runner. MUST NOT introduce Vitest. This is Expo's supported setup; Vitest has no official React Native support.
- Jest and `jest-expo` MUST be installed at the versions the Expo SDK expects (`pnpm exec expo install jest-expo jest`).
- From React Native Testing Library 14 (Expo SDK 58), `render`, `renderHook`, `fireEvent`, and `act` are async and MUST be awaited.

## File location and naming

- Tests MUST live next to the code they test: either beside the source file, or in a `__tests__/` folder in the same directory.
- Test files MUST be named `<name>.test.ts` / `<name>.test.tsx` in either location, so every runner picks them up with its default config.
- Unit and integration tests MUST NOT live in a separate top-level test tree.
- Shared test setup and helpers (MSW handlers, render wrappers) MAY live in a top-level `tests/` folder.
- `describe` MUST name the unit under test exactly (function, hook, or component name).
- `it` MUST state observable behavior in plain language, readable as a sentence.

```ts
// ✅
describe("formatPrice", () => {
  it("rounds to two decimals", () => { ... });
  it("throws on negative amounts", () => { ... });
});
```

```ts
// ❌ Vague names that describe the test, not the behavior
describe("price tests", () => {
  it("works", () => { ... });
  it("test 2", () => { ... });
});
```

## Mocking policy

Mock at boundaries. Everything inside the boundary runs for real.

- Network MUST be mocked with [MSW](https://mswjs.io/) request handlers. Unit and integration tests MUST NOT hit a real network.
- Time MUST be controlled with fake timers (`vi.useFakeTimers` / `jest.useFakeTimers`) when behavior depends on it, and restored in `afterEach`.
- MUST NOT mock internals of the unit under test, and MUST NOT assert on internal calls that have no observable effect.
- MUST NOT mock registry components or the unit's own child components, except heavy irrelevant ones (charts, maps, editors). Such a mock MUST carry an `EXCEPTION(testing)` comment (see [`conventions.md`](./conventions.md)).

```ts
// ✅ Boundary mock: MSW handler
server.use(
  http.get("/api/orders", () => HttpResponse.json([]))
);
```

```ts
// ❌ Implementation mock: breaks on refactor, tests nothing real
vi.spyOn(useOrders, "fetchOrders");
expect(fetchOrders).toHaveBeenCalledTimes(1);
```

## Coverage

- Coverage percentage MUST NOT be a merge gate. A project MUST NOT configure a coverage threshold that fails CI.
- Coverage reports MAY be generated to find untested critical code. Read them per file, not as one number.
- MUST NOT write tests to raise a coverage number.

## Flaky tests

- A test that fails intermittently without a code cause MUST be quarantined (`it.skip` with a linked issue) as soon as the flake is confirmed. A flaky gate trains people to ignore red CI, which is worse than no gate.
- A quarantined test MUST be fixed or deleted within 14 days. After that, delete it — a permanently skipped test is dead code.
- MUST NOT mask flakiness with blanket CI retries. Playwright's per-test `retries` MAY be used, but a test that needs retries to pass is flaky and falls under this policy.

## End-to-end

- End-to-end tests MUST cover the critical flows, with one happy-path spec per flow on the list. Edge cases and failure paths belong in integration tests.
- Each spec MUST create or seed its own data. Specs MUST NOT depend on execution order or on state left by another spec.
- E2E specs live in `e2e/` at the repository root. They test the app, not a module, so the co-location rule doesn't apply.

### Stacks A and B

- End-to-end tests MUST use Playwright.
- Selectors MUST target user-facing roles, labels, and text. MUST NOT use CSS/XPath selectors coupled to markup.
- Assertions MUST be web-first (`await expect(locator)…`), which retry until the condition holds. MUST NOT wait with `page.waitForTimeout`.

```ts
// ✅ Web-first: retries until the status shows the text or the timeout expires
await expect(page.getByRole("status")).toHaveText(/saved/i);
```

```ts
// ❌ Reads the text once and asserts on that snapshot: flaky
expect(await page.getByRole("status").textContent()).toMatch(/saved/i);
```

The accessibility CI gate runs an automated scan inside every end-to-end spec. It is defined in [`accessibility.md`](./accessibility.md), not here.

### Stack C

- End-to-end tests MUST use [Maestro](https://maestro.dev/). Flows are YAML files in `e2e/`.
- Flows MUST select elements by `testID`, which Maestro matches with its `id` selector.
- Flows MUST NOT select by visible text. The app is translated, so text is not a stable selector.

The `testID` rule covers Maestro flows only. React Native Testing Library tests still query by role, label, or text first (see [Runner and libraries](#runner-and-libraries)).

```yaml
# ✅ Selects by testID: stable when the copy or the locale changes
- tapOn:
    id: "sign-in-email"
- inputText: "user@example.com"
- tapOn:
    id: "sign-in-submit"
```

```yaml
# ❌ Selects by visible text: breaks when the copy or the locale changes
- tapOn: "Sign in"
```

## Storybook (Stacks A and B)

- Shared UI components (registry components and reusable feature components) MUST have stories covering each meaningful variant and the required loading, empty, and error states.
- Stories are the visual spec — styling and variant appearance are reviewed there, not asserted in unit tests.
- Interaction behavior MAY be tested in stories with `play` functions when it keeps the story self-documenting; logic-heavy behavior still belongs in Vitest.
- Stories with `play` functions SHOULD run as tests through `@storybook/addon-vitest`. The Storybook test-runner does not support Storybook 11.
- One-off page compositions SHOULD NOT have stories.

## Stack notes

### Stack A

- Async Server Components and Server Actions don't render meaningfully under RTL. Extract their logic (validation, mapping, authorization checks) into pure functions and unit test those; the wiring is covered by the end-to-end specs.

### Stack B

- Route loaders are plain functions — test them directly with mocked boundaries. MUST NOT spin up the router to test loader logic.
- On TanStack Start, test files MUST NOT live under `src/routes/`: the route generator treats a script file there as a route. Test the feature screen or the domain module instead.

### Stack C

- Test files MUST NOT live anywhere under `src/app`, including in `__tests__/` folders: Expo Router treats every file there as a route or layout. Test the feature screen instead.
- Navigation and route guards MUST be tested with `expo-router/testing-library`.
- Network mocks MUST use MSW's Node integration inside Jest.

## CI gates

- The unit and integration suite MUST pass on every PR, run with the same one command.
- End-to-end tests for the critical flows MUST pass before every production deploy (on Stack C, before every production release). They SHOULD run on every PR if runtime allows.
- A PR that changes behavior in a MUST-be-tested area or a critical flow without touching tests SHOULD be questioned in review.
