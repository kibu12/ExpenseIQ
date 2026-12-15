# Phase 6 — Editorial Ledger UI Redesign

## Scope

The client now uses the warm alabaster and editorial ledger visual system across
authentication, the authenticated shell, Dashboard, Transactions, Budgets, and
shared feedback and modal components. Express routes, MongoDB models, API
payloads, JWT handling, user ownership, and financial calculation utilities
remain unchanged.

## Design system

The shared tokens in `client/src/index.css` define the canvas and surface colors,
ink hierarchy, borders, forest accent, positive/warning/expense colors, radii,
and component styles. `client/index.html` loads Fraunces for display headings,
Plus Jakarta Sans for interface text, and JetBrains Mono for numeric figures,
dates, and kickers. System font fallbacks remain available if Google Fonts
cannot be reached.

The brand mark and primary actions use ink on white. Authenticated navigation
uses a fixed 248px desktop sidebar and a keyboard-operable mobile drawer. The
main content is capped at 1200px. Authentication uses a 50/50 editorial and
form split on large screens and a single-column form on smaller screens.

Dashboard keeps the current-month income, expense, balance, category spending,
recent transactions, and budget usage views. Charts and accessible text
breakdowns use the same fetched records. Transaction and budget lists retain
their filters, pagination, period selection, create/edit flows, and now use
explicit accessible delete confirmations.

## Financial and API integrity

- Currency values remain integer paise in state, API requests, and calculations.
- Existing exact decimal parsing (`rupeesToPaise`) is retained rather than
  introducing binary floating-point conversion for rupee inputs. Invalid
  fractional-paise values remain rejected.
- Display formatting uses the existing `formatCurrency` helper and numeric
  typography; checked aggregation continues to fail explicitly on overflow.
- Dashboard and budget status colors use green below 75%, warning from 75%
  through 100%, and expense color above 100%.
- No production API, authentication, ownership, or database files changed.

## Accessibility and responsive behavior

Shared buttons and fields have visible focus styles. Modal dialogs trap keyboard
focus, close on Escape, and restore focus; the mobile navigation drawer also
supports Escape and focus containment. Loading, error, empty, progress, and
chart states have accessible status or label text. Reduced-motion preferences
are respected.

The isolated browser integration suite checks dashboard horizontal overflow at
375px, 768px, and 1280px, and navigates to Transactions and Budgets from the
mobile drawer without horizontal overflow. The auth screens were also visually
inspected in the browser at 375px and 1440px. Screenshots were displayed during
the implementation session; no screenshot files were added to the repository.
The Phase 4 browser harness now uses a deterministic desktop viewport, follows
the explicit delete-confirmation buttons, and checks mobile navigation and
responsive overflow; these are test-only changes.

## Verification

| Command | Result |
|---|---|
| `npm test --workspace=client` | Exit 0; 13 tests passed, 0 failed. |
| `npm run lint --workspace=client` | Exit 0; no warnings. |
| `npm run build --workspace=client` | Exit 0; Vite 8.4.2 transformed 2,901 modules and produced the client bundle. |
| `npm test --workspace=server` | Final sequential run: exit 0; 15 tests passed, 0 failed. |
| `npm run test:integration --workspace=server` | Exit 0; authentication, transactions, budgets, dashboard, persistence, overflow, cross-user authorization, throttling, and responsive workflows passed against the isolated MongoMemoryServer. |

An earlier parallel server-test run had one timeout in the “MongoDB unavailable”
shutdown test. The isolated test and a subsequent full sequential server run
both passed. Intermediate browser runs exposed and led to fixes for a chart
legend overflow and a reload synchronization race; the final browser run passed
all listed workflows. No dependencies were added or changed.

`git diff --check` passed. Git emitted a line-ending normalization warning for
`client/index.html` (LF will be converted to CRLF); there were no whitespace
errors.

## Follow-up

Google Fonts require network access; the declared system fallbacks keep the
interface readable offline. No backend or API follow-up is required for this
presentation-only change.
