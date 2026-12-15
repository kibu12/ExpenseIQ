# Phase 4 Integration Verification

## Architecture

`server/scripts/phase4-integration.mjs` starts a self-contained test stack:

- A dedicated `MongoMemoryServer` database named `expenseiq_phase4_integration`
  is created for each run. A second MongoDB connection checks persisted records
  directly. The configured developer or production database is never used.
- Express runs as a child process with a random JWT secret and the isolated
  MongoDB URI. Vite runs with its API base URL pointed at that child process.
- A temporary headless Chrome, Chromium, or Edge profile is driven through the
  browser's DevTools Protocol. The harness exercises real React forms, routes,
  filters, pagination, reloads, and confirmation dialogs.
- The script stops the processes and database and removes its temporary files
  in its cleanup path. It exits non-zero on assertion or setup failure.

The browser executable can be selected with `EXPENSEIQ_TEST_BROWSER`; otherwise
the harness searches standard Chrome and Edge install locations.

## Authentication evidence

The browser workflow registers a user with a mixed-case email, verifies the
normalized MongoDB user and bcrypt password hash, and checks the safe profile
response. It also exercises duplicate registration, invalid credentials,
successful sign-in, session restoration after reload, logout, expired and
malformed token cleanup, and protection against a stale unauthorized response
clearing a replacement session.

## Transaction workflow evidence

The browser creates one income and one expense and the harness verifies both
documents and integer-paise amounts in MongoDB. It edits the expense, filters
using both type and category, reloads and confirms the edit persisted, deletes
the expense, and verifies it stays deleted after reload. Twenty additional
records are created through the authenticated API to verify the UI's 20-record
page size and two-page navigation; MongoDB and a reload confirm persistence.

## Budget workflow evidence

The browser creates a current-month category budget and the harness verifies
its MongoDB record. It checks that a second budget for the same category and
month is rejected, updates the limit, deletes the budget, and reloads to verify
that the empty-state UI agrees with MongoDB.

## Dashboard calculation evidence

The harness seeds a known current-month fixture and verifies it in MongoDB:

| Record | Amount |
|---|---:|
| Income | 150,000 paise |
| Food expense | 40,000 paise |
| Transport expense | 10,000 paise |
| Food budget | 100,000 paise |

The browser displays income ₹1,500.00, expenses ₹500.00, net balance
₹1,000.00, category totals of food ₹400.00 and transport ₹100.00, and food
budget utilisation of 40%. The same results are checked again after reload.

The overflow scenario sets the food allocation to `Number.MAX_SAFE_INTEGER`
and adds a one-paise allocation. A second scenario leaves budget utilisation
within range but adds unbudgeted expenses whose overall total exceeds the safe
integer range. In both cases the browser displays an explicit
safe-integer-range error and withholds the financial summary rather than
displaying partial totals.

## Database persistence and authorization

MongoDB records are checked after create, update, and delete operations rather
than inferring persistence from UI success messages alone. The transaction and
dashboard reload checks additionally confirm data survives a browser reload.

For cross-user authorization, a second user is registered and given a private
transaction and budget. User A receives HTTP 404 when attempting to read,
modify, or delete either User B record. Direct MongoDB checks confirm User B's
records remain unchanged, and User A's list responses do not include them.

## Commands and observed results

Commands were run from the repository root on the Phase 4 branch.

| Command | Observed result |
|---|---|
| `npm test --workspace=client` | 7 tests; 7 passed, 0 failed |
| `npm run lint --workspace=client` | Exit code 0 |
| `npm run build --workspace=client` | Exit code 0; Vite built 2,898 modules |
| `npm test --workspace=server` | 12 tests; 12 passed, 0 failed |
| `npm run test:integration --workspace=server` | Exit code 0; all nine workflow evidence lines printed |

Client unit-test summary:

```text
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

Server test summary:

```text
ℹ tests 12
ℹ suites 0
ℹ pass 12
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

The successful browser integration command printed:

```text
Stack: Express health 200, expected CORS origin, isolated MongoDB connected with zero users.
Vite: application HTML returned HTTP 200.
Browser: Vite rendered React and redirected anonymous navigation to /login.
Auth: browser registration, duplicate and bad-password messages, login, profile restore, logout, expired/invalid token cleanup, and stale 401 protection passed. MongoDB persisted one normalized owner with a bcrypt hash.
Transactions: browser-created income and expense persisted to the isolated MongoDB database.
Transactions: amount edit persisted; combined type/category filters returned only the matching expense.
Transactions: delete persisted; reload retained income and confirmed the deleted expense stays absent.
Transactions: pagination displayed 21 persisted records across two pages; reload retained the records.
Budgets: monthly budget create/update/delete persisted; duplicate category/month was rejected; reload showed the database state.
Dashboard: persisted fixtures produced income ₹1,500.00, expenses ₹500.00, net ₹1,000.00, food ₹400.00, transport ₹100.00, and 40% food-budget utilisation before and after reload.
Dashboard overflow: allocation and overall expense overflows both showed an explicit error and withheld the financial summary.
Authorisation: two users were isolated; User A received 404 for User B transaction/budget read, update, and delete attempts; B records remained unchanged and absent from A lists.
```

The production build also emitted Vite's advisory that the minified JavaScript
chunk exceeds 500 kB (the generated JavaScript bundle was 800.27 kB). This did
not fail the build.

## Known limitations

- The browser integration command requires an installed compatible browser and
  a working MongoMemoryServer binary download/cache. It is not a browser-driver
  package and intentionally introduces no additional dependency.
- The browser scenarios cover the current desktop workflow and the listed
  assertions; they are not exhaustive across browsers, devices, locales, or
  every form-validation case.
-   Dashboard summaries are withheld when income, expense, allocation, or
  budget-matched spending totals exceed JavaScript's safe integer range.
