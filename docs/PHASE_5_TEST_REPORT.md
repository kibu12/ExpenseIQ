# Phase 5 Test and Verification Report

## Context

- Branch: `phase-5-testing-security`
- Baseline: `91afdbaae668c9fdca7000f50ab8627a0ab05b25`
- All commands below ran from the repository root.
- The browser suite uses its own `MongoMemoryServer`; no production or developer
  database was used.
- Results reflect commands actually executed in this session.

## Required verification commands

| Exact command | Exit code | Tests / outcome | Warnings |
|---|---:|---|---|
| `npm test --workspace=client` | 0 | 13 tests; 13 passed, 0 failed | None |
| `npm run lint --workspace=client` | 0 | ESLint completed with no diagnostics | None |
| `npm run build --workspace=client` | 0 | Vite transformed 2,899 modules and emitted an entry bundle and lazy Dashboard chunk | No chunk-size advisory after route splitting |
| `npm test --workspace=server` | 0 | 15 tests; 15 passed, 0 failed | None |
| `npm run test:integration --workspace=server` | 0 | Isolated browser/API/MongoDB workflow completed; all assertions passed | None |

### Client unit-test summary

```text
ℹ tests 13
ℹ suites 0
ℹ pass 13
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Coverage includes budget utilisation, overflow followed by additional valid
values, checked paise addition, rupee/paise conversion boundaries, currency
formatting, leap-month date bounds, and date-input formatting.

### Server test summary

```text
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Coverage includes database-gated startup and failure, unsafe environment
configuration, authentication and token handling, IP/account auth throttling
and `Retry-After`, transaction CRUD/ownership/filtering/pagination/validation,
NoSQL-shaped query/body rejection, safe-integer boundaries, budget CRUD,
duplicate rejection, and API error envelopes.

### Browser integration evidence

`npm run test:integration --workspace=server` completed with exit code 0. Its
successful run printed:

```text
Stack: Express health 200, expected CORS origin, isolated MongoDB connected with zero users.
Vite: application HTML returned HTTP 200.
Browser: Vite rendered React and redirected anonymous navigation to /login.
Auth/dashboard empty state: registration, duplicate and bad-password messages, login, profile restore, logout, expired/invalid token cleanup, stale 401 protection, and zero-value dashboard state passed. MongoDB persisted one normalized owner with a bcrypt hash.
Transactions: browser-created income and expense persisted to the isolated MongoDB database.
Transactions: amount edit persisted; combined type/category filters returned only the matching expense.
Transactions: delete persisted; reload retained income and confirmed the deleted expense stays absent.
Transactions: pagination displayed 21 persisted records across two pages; reload retained the records.
Budgets: monthly budget create/update/delete persisted; duplicate category/month was rejected; reload showed the database state.
Dashboard: persisted fixtures produced income ₹1,500.00, expenses ₹500.01, net ₹999.99, food ₹400.00, transport ₹100.00, constructor ₹0.01, and 40% food-budget utilisation before and after reload.
Dashboard: allocation and overall expense overflows withheld all totals; simulated API failure showed an error without stale financial summaries.
Authorisation: two users were isolated; User A received 404 for User B transaction/budget read, update, and delete attempts; B records remained unchanged and absent from A lists.
Authentication throttling: repeated normalized-account login failures and registration requests were limited with HTTP 429.
```

The harness also submits a transaction form twice synchronously and verifies
that exactly one record was written.

### Build output

The production build produced:

```text
dist/assets/index-h6tyCWN1.js      357.14 kB │ gzip: 114.28 kB
dist/assets/Dashboard-FC7oPLv6.js  445.15 kB │ gzip: 125.94 kB
```

The dashboard route is lazy-loaded, moving the chart-dependent page out of the
initial bundle. The largest emitted chunk is now below Vite's 500 kB advisory
threshold.

## Security/dependency check

| Exact command | Exit code | Result |
|---|---:|---|
| `npm audit` | 0 | `found 0 vulnerabilities` |

This is the registry advisory result for the currently locked dependency tree,
not a guarantee against future advisories or deployment-specific risks.

## Failed test attempts and resolutions

- During implementation, a browser regression was added before its fix. It
  failed with `Rapid duplicate form submissions must create only one
  transaction` (`2 !== 1`), confirming that the UI could submit twice. A
  synchronous in-flight ref guard was added; the final browser run passed with
  exactly one record.
- Early browser-suite runs encountered transient DevTools execution-context
  changes and controls queried during route transitions. The harness now retries
  execution-context restoration and waits for controls to be available. The
  final integration command completed successfully.
- No required final verification command remains failed.

## Warnings and known gaps

- Adding `express-rate-limit` caused npm to report that the environment's
  install-script allowlist does not include `mongodb-memory-server`'s
  postinstall. Installation completed; the cached MongoDB binary was available,
  and both MongoMemoryServer-backed suites ran successfully.
- The current rate-limit store is process-local memory. Multi-instance
  production deployments need a shared store and proxy-aware trusted-client-IP
  configuration.
- Browser testing uses the available local headless browser and does not
  replace cross-browser, mobile, deployment, or penetration testing.
- No deployed TLS/proxy configuration, MongoDB network policy, or production
  secret configuration was available for verification.
