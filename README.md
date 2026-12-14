# ExpenseIQ

ExpenseIQ is a personal expense management MVP. Phase 2 adds MongoDB-backed
authentication and user-owned transaction and budget APIs. The React frontend
remains a Phase 1 foundation; frontend integration and dashboard features are
intentionally deferred.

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

## Run

Start the frontend and API together:

```powershell
npm run dev
```

- Frontend: <http://localhost:5173>
- API health: <http://localhost:5000/api/health>

The health endpoint remains available once the server has connected to MongoDB.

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
₹125.50 is represented as `12550`). Registration hashes passwords with bcrypt;
resource ownership is derived from the verified JWT, never from request data.

## Tests

Run the backend integration suite:

```powershell
npm test --workspace=server
```

Tests use an isolated ephemeral MongoDB instance and remove test documents between
cases. They do not connect to the configured developer database.

## Phase 2 scope

MongoDB models, authentication, validation, centralized errors, transaction and
budget APIs, and backend tests are implemented. React authentication screens,
dashboard UI, analytics, deployment, and database-backed frontend integration
remain out of scope.
