# Phase 5 Security and Reliability Audit

## Audit scope and baseline

- Repository: `kibu12/ExpenseIQ`
- Branch: `phase-5-testing-security`
- Baseline: `91afdbaae668c9fdca7000f50ab8627a0ab05b25`
- The worktree was clean before the branch was created. The remote
  `origin/phase-4-api-integration` pointed to the same baseline commit.
- Reviewed the tracked client and server source, package manifests and lockfiles,
  existing API and browser tests, README, and API documentation. The security
  review was read-only; the dependency advisory check was run with `npm audit`.

## Confirmed findings

### F-01 — Missing authentication throttling

- **Severity:** Medium
- **Affected files:** `server/src/routes/auth.routes.js` (registration and login
  routes); `server/src/app.js` (no application-level limiter)
- **Reproduction scenario:** Repeated unauthenticated login attempts receive
  regular credential-failure responses; no application-level request limit or
  retry response is configured. This permits password guessing or credential
  stuffing to continue at the application's full request rate.
- **Root cause:** Authentication endpoints are mounted without a rate-limiting
  middleware. The existing generic credential error prevents account
  enumeration but does not limit attempts.
- **Recommended correction:** Add bounded throttling to authentication routes
  using a maintained middleware. Key limits on source and normalized account
  identity, return a retry response, and keep registration policy explicit.
- **Stage 1 status:** Confirmed; subsequently remediated and tested in Stage 2/3.
- **Implemented:** Login and registration now use `express-rate-limit` with an
  IP limit of 30 attempts and a normalized-account-plus-IP limit of 5 attempts
  per 15 minutes. Login successes do not consume the failed-attempt account
  budget. A `429 RATE_LIMITED` response includes standard rate-limit and
  `Retry-After` headers. Email values are SHA-256 hashed for limiter keys.
- **Remaining limitation:** The default store is in-process memory. Deployments
  with multiple API instances or restarts need a shared store and proxy-aware
  IP configuration to enforce a global limit.
- **Review evidence:** Read-only security review, `server/src/routes/auth.routes.js`
  lines 9–10 and `server/src/app.js` lines 12–18, 27–29.

### F-02 — Budget screen can turn overflow into a zero-looking amount

- **Severity:** Medium (financial integrity)
- **Affected files:** `client/src/pages/Budgets.jsx` (monthly actual aggregation);
  `client/src/utils/money.js` (`formatCurrency`)
- **Reproduction scenario:** The API accepts each amount as a positive safe
  integer. With an expense of `Number.MAX_SAFE_INTEGER` paise followed by a
  one-paise expense in the same budget category, the screen's reduction
  produces an unsafe total. `formatCurrency` formats an unsafe integer as
  `₹0.00`. A local reproduction returned
  `{"total":9007199254740992,"safe":false,"formatted":"₹0.00"}`.
- **Root cause:** The Budgets screen adds transaction amounts without checking
  that the accumulated integer remains safe; the display formatter's invalid
  input fallback is indistinguishable from a genuine zero.
- **Recommended correction:** Use checked integer-paise aggregation and show an
  explicit error/withhold affected budget figures when totals exceed the safe
  range. Do not silently substitute zero or partial totals.
- **Stage 1 status:** Confirmed; subsequently remediated and regression-tested
  in Stage 2/3.
- **Implemented:** Shared safe-integer paise addition now throws instead of
  accepting an unsafe accumulated total. Dashboard summaries and Budgets
  category totals are withheld with an explicit alert when calculation would
  overflow. Currency formatting now throws on unsafe inputs instead of making
  them look like zero.

### F-03 — Rapid transaction form submissions create duplicate records

- **Severity:** Medium (financial integrity)
- **Affected file:** `client/src/pages/Transactions.jsx`
- **Reproduction scenario:** In the transaction form, invoke `requestSubmit()`
  twice synchronously after entering a valid transaction. The integration run
  created two MongoDB transaction records from the same submission.
- **Root cause:** React's `pending` state disables the submit button after
  rendering, but there was no synchronous in-flight guard. Repeated submit
  events in the same event batch entered the asynchronous handler twice before
  the button could prevent the second request.
- **Recommended correction:** Add a synchronous ref guard around the create or
  update request and release it in `finally`.
- **Stage 1 status:** Confirmed by the integration reproduction; subsequently
  fixed and regression-tested.
- **Implemented:** Transaction submission uses a ref guard, with a browser
  regression that submits twice and asserts exactly one MongoDB record.

### F-04 — Reserved category names break dashboard category totals

- **Severity:** Low (data correctness)
- **Affected file:** `client/src/pages/Dashboard.jsx`
- **Reproduction scenario:** Create an expense with the valid category name
  `constructor`. The dashboard's plain-object accumulator reads the inherited
  `constructor` function as the prior total, resulting in a non-numeric chart
  value. A local reproduction confirmed it also fails to account for
  `__proto__` as an ordinary category key.
- **Root cause:** User-provided category labels were used as keys in a normal
  object without excluding inherited property names.
- **Recommended correction:** Aggregate category totals with `Map` or a
  null-prototype object and preserve integer-safe addition.
- **Stage 1 status:** Confirmed by local reproduction; subsequently fixed and
  regression-tested in the browser integration workflow.
- **Implemented:** A `Map` now holds category totals. The integration workflow
  includes `constructor` and verifies its paise amount in the dashboard.

## Controls confirmed by code and existing tests

- Passwords are hashed with bcrypt; safe-user projections exclude password
  hashes from API responses.
- JWTs are validated, expired tokens are rejected, and user identity comes
  from the verified token rather than request fields.
- Zod request schemas reject unknown body/query fields, constrain amounts to
  positive safe integers, validate date ranges, and validate MongoDB IDs.
- Transaction and budget queries and updates are scoped by authenticated
  `userId`; existing tests cover cross-user access denial.
- CORS is configured for one exact client origin, Helmet is enabled, JSON
  request bodies are bounded, and the error middleware returns generic
  unexpected-error responses without stack traces.
- MongoDB connection and index initialization complete before the server
  listens. Startup failure is explicit.
- `npm audit` reported zero known dependency vulnerabilities at the time of
  this audit.

These controls do not establish the security of deployment configuration.

## Coverage gaps to address

- Client unit tests cover money, date, and budget utility calculations. The existing
  headless-browser integration harness covers primary authentication, CRUD,
  dashboard, persistence, and cross-user workflows, but does not exercise all
  client validation and API failure states.
- Existing server tests cover core CRUD, validation, ownership, authentication,
  malformed JSON, rate limiting, and database outage startup behavior.

## Remaining risks and limitations

- No deployment configuration was available to verify upstream throttling,
  production TLS, MongoDB network ACL/TLS settings, or deployed secret quality.
- JWT logout is client-side token removal; already-issued tokens remain valid
  until expiration. There is no token revocation store.
- Dependency audit results are time-sensitive and do not guarantee that future
  advisories will not affect the current lockfiles.
- Severity ratings are application-context estimates, not a penetration-test
  rating or a substitute for deployment-specific threat modeling.

## Tooling attribution

The security review was performed by a read-only security-review subagent and
the application audit/implementation by Copilot SDK in VS Code. No Code0 or
Codex contribution is claimed.
