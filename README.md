# ExpenseIQ

ExpenseIQ is a personal expense management MVP with a React 19/Vite frontend,
JWT authentication, MongoDB-backed transactions and monthly budgets.

## Requirements

- Node.js 22.12 or newer (or a supported LTS compatible with the installed Vite)
- npm
- MongoDB local service or Atlas database reachable through `MONGODB_URI`

## Setup

From the repository root, install all workspace dependencies:

```powershell
npm install
Copy-Item server\.env.example server\.env
```

Edit `server/.env` with a reachable MongoDB URI and a randomly generated
`JWT_SECRET` of at least 32 bytes. For example, generate a secret locally with:

```powershell
node -e "console.log(require('node:crypto').randomBytes(64).toString('hex'))"
```

Do not commit `server/.env`. The API refuses to start without a valid MongoDB URI
and a non-placeholder JWT secret. It connects to MongoDB and prepares model
indexes before accepting requests.

For the frontend, copy `client/.env.example` to `client/.env` if a custom API
origin is needed:

```powershell
Copy-Item client\.env.example client\.env
```

`VITE_API_BASE_URL` defaults to `http://localhost:5000/api` and is public Vite
configuration. Never place database credentials or JWT secrets in the frontend.

## Run

Start the frontend and API together:

```powershell
npm run dev
```

- Frontend: <http://localhost:5173>
- API health: <http://localhost:5000/api/health>

The health endpoint remains available once the server has connected to MongoDB.

## Frontend features

- Register and login with session restoration through `/api/auth/me`
- Protected Dashboard, Transactions and Budgets routes
- SessionStorage JWT handling and logout
- Current-month dashboard metrics, charts, budget usage and recent activity
- Paginated transaction history with type, category and date filters
- Transaction create, edit and delete flows
- Monthly budget create, edit and delete flows
- Responsive desktop sidebar and compact mobile navigation

Protected client routes improve the experience but are not an authorization
boundary. The API remains authoritative and scopes every private resource to
the authenticated JWT subject.

## Frontend routes

| Route | Purpose |
|---|---|
| `/login` | Sign in |
| `/register` | Create an account |
| `/dashboard` | Current-month overview |
| `/transactions` | Transaction management |
| `/budgets` | Monthly budget management |

## Backend API

All API responses use a `{ "success": true, "data": ... }` success envelope and a
consistent error envelope. Private endpoints require a JWT bearer token.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Transactions | `POST`, `GET /api/transactions`; `GET`, `PATCH`, `DELETE /api/transactions/:id` |
| Budgets | `POST`, `GET /api/budgets`; `GET`, `PATCH`, `DELETE /api/budgets/:id` |

See [docs/API.md](docs/API.md) for request schemas, filters, response examples,
and authentication details.

Money fields use integer paise at the API boundary and in MongoDB (for example,
₹125.50 is represented as `12550`). The frontend accepts rupee decimal values,
validates them strictly, and converts them to paise before API requests. Valid
rupee values have at most two decimal places and positive safe-integer paise
values. Dashboard and budget calculations use integer paise aggregation.

Registration hashes passwords with bcrypt; resource ownership is derived from
the verified JWT, never from request data.

## Tests

Run the backend integration suite:

```powershell
npm test --workspace=server
```

Tests use an isolated ephemeral MongoDB instance and remove test documents between
cases. They do not connect to the configured developer database.

Run the Phase 4 browser integration workflow:

```powershell
npm run test:integration --workspace=server
```

This starts an isolated Express/Vite stack and dedicated MongoMemoryServer,
drives the application in headless Chrome, Chromium, or Edge, and removes its
temporary test data. Install a supported browser or set `EXPENSEIQ_TEST_BROWSER`
to its executable path. The test never uses the configured developer database.

Build and lint the client:

```powershell
npm run build --workspace=client
npm run lint --workspace=client
```

## Implementation status

Phase 4 provides browser-verified authentication, transaction, budget, dashboard,
and cross-user authorization workflows on the Phase 2 MongoDB APIs. See
[docs/PHASE_4_INTEGRATION.md](docs/PHASE_4_INTEGRATION.md) for the architecture,
verified scenarios, actual test results, and limitations.

Phase 5 adds authentication throttling, checked financial aggregation, and
expanded regression/security coverage. See
[docs/PHASE_5_SECURITY_AUDIT.md](docs/PHASE_5_SECURITY_AUDIT.md) and
[docs/PHASE_5_TEST_REPORT.md](docs/PHASE_5_TEST_REPORT.md) for findings and
executed verification results.

Phase 6 refreshes the client with the warm Editorial Ledger design system while
preserving the existing routes, API contracts, authentication, CRUD workflows,
and integer-paise calculations. See
[docs/PHASE_6_UI_REDESIGN.md](docs/PHASE_6_UI_REDESIGN.md) for the UI changes,
responsive checks, and actual verification results.
