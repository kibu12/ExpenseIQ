# ExpenseIQ API

Base URL in local development: `http://localhost:5000`

The API connects to MongoDB before listening. `GET /api/health` retains the Phase
1 response and is available after successful database initialization.

## Authentication and response format

Registration and login return a JWT. Send it on every private request:

```http
Authorization: Bearer <token>
```

Successful responses use:

```json
{
  "success": true,
  "data": {}
}
```

Errors use:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [
      { "path": "email", "message": "Invalid email address" }
    ]
  }
}
```

Validation details include field paths and messages, not submitted values. Unknown
request body fields are rejected. Unauthenticated requests receive `401`;
malformed input receives `400`; missing or non-owned records receive `404`;
duplicate records receive `409`.

## Environment and startup

Copy `server/.env.example` to `server/.env`, configure a reachable local or Atlas
MongoDB URI, and replace the JWT placeholder with a random secret of at least 32
bytes. The server validates configuration before connecting and does not log the
URI or JWT secret. `JWT_EXPIRES_IN` accepts positive durations such as `1d` or
`15m`.

| Variable | Required | Purpose |
|---|---:|---|
| `PORT` | No | API port; defaults to `5000` |
| `NODE_ENV` | No | Runtime environment |
| `MONGODB_URI` | Yes | MongoDB connection URI |
| `JWT_SECRET` | Yes | JWT signing and verification key; minimum 32 bytes |
| `JWT_EXPIRES_IN` | No | Token lifetime; defaults to `1d` |
| `CLIENT_URL` | No | Exact allowed CORS origin without a trailing slash; defaults to `http://localhost:5173` |

Start both workspaces from the repository root with `npm run dev`. The backend
does not accept API traffic if MongoDB connection or index initialization fails.

## Money representation

Transaction `amountPaise` and budget `limitPaise` are positive safe integers in
paise at both the request/response boundary and in MongoDB. The API does not
silently convert rupees. For example, ₹125.50 is `12550`. Responses return the
same integer paise fields.

## Endpoint inventory

### Health

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | No | Phase 1 health response |

### Authentication

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | No | Create an account and return a safe user plus token (`201`) |
| POST | `/api/auth/login` | No | Verify credentials and return a safe user plus token (`200`) |
| GET | `/api/auth/me` | Bearer | Return the authenticated user's safe profile |

Registration requires `name` (2–80 trimmed characters), `email`, and `password`
(8–128 characters and no more than 72 UTF-8 bytes for bcrypt compatibility).
Email is trimmed and lowercased. Currency defaults to `INR`. Duplicate emails
return `409`; login returns the same generic invalid-credentials message for an
unknown email and an incorrect password. Password hashes are never returned.

Example registration request (also covered by the integration suite):

```powershell
$registration = Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:5000/api/auth/register `
  -ContentType 'application/json' `
  -Body '{"name":"Test User","email":"person@example.test","password":"a-safe-test-password"}'
$token = $registration.data.token
```

### Transactions

All transaction endpoints require a bearer token. A client cannot supply or
change `userId`; every query is scoped to the JWT subject. Attempting to access a
different user's transaction returns `404`.

| Method | Path | Description |
|---|---|---|
| POST | `/api/transactions` | Create an owned transaction (`201`) |
| GET | `/api/transactions` | List owned transactions |
| GET | `/api/transactions/:id` | Read one owned transaction |
| PATCH | `/api/transactions/:id` | Update explicitly allowed fields |
| DELETE | `/api/transactions/:id` | Delete an owned transaction |

Create fields: `title`, `amountPaise`, `type` (`income` or `expense`), `category`,
optional `description`, and optional ISO-8601 `transactionDate`. Category is
trimmed and lowercased. `amountPaise` must be a positive safe integer.

List query parameters:

| Parameter | Rules |
|---|---|
| `page` | Integer 1–1,000,000; defaults to `1` |
| `limit` | Integer 1–100; defaults to `20` |
| `type` | Optional `income` or `expense` |
| `category` | Optional category, trimmed and lowercased |
| `startDate`, `endDate` | Optional ISO-8601 date-times; start must not be after end |

Results sort by `transactionDate` descending and then `createdAt` descending.
The response includes `data.transactions` and `data.pagination` with `total`,
`page`, `limit`, and `totalPages`.

Example create request (also covered by the integration suite):

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:5000/api/transactions `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType 'application/json' `
  -Body '{"title":"Coffee","amountPaise":12550,"type":"expense","category":"Food","transactionDate":"2026-03-10T12:00:00.000Z"}'
```

### Budgets

All budget endpoints require a bearer token. Ownership is derived from the
authenticated identity. Duplicate category/month/year budgets for the same user
return `409`; categories are trimmed and lowercased.

| Method | Path | Description |
|---|---|---|
| POST | `/api/budgets` | Create a monthly category budget (`201`) |
| GET | `/api/budgets` | List owned budgets |
| GET | `/api/budgets/:id` | Read one owned budget |
| PATCH | `/api/budgets/:id` | Update explicitly allowed fields |
| DELETE | `/api/budgets/:id` | Delete an owned budget |

Create fields: `category`, positive safe-integer `limitPaise`, `month` (1–12), and
`year` (2000–2100). Listing accepts optional `month` and `year` filters.

Example create request (also covered by the integration suite):

```powershell
Invoke-RestMethod `
  -Method Post `
  -Uri http://localhost:5000/api/budgets `
  -Headers @{ Authorization = "Bearer $token" } `
  -ContentType 'application/json' `
  -Body '{"category":"Food","limitPaise":250000,"month":3,"year":2026}'
```

## Error behavior

The centralized handler maps validation and malformed JSON to `400`, missing or
expired bearer tokens to `401`, missing/non-owned resources to `404`, duplicate
email/budget keys to `409`, oversized JSON bodies to `413`, and unexpected errors
to a generic `500` response. Stack traces and database connection details are
not returned to clients.

## Automated tests

Run `npm test --workspace=server`. The Node.js built-in test runner uses
`mongodb-memory-server` and Supertest with an isolated ephemeral database. The
suite covers database-gated server startup, registration/login/profile,
password hashing, token errors, transaction and budget CRUD, filters,
pagination, validation, duplicate handling, and cross-user access.
