# ExpenseIQ

ExpenseIQ is a personal expense management MVP. Phase 1 establishes the React/Vite
frontend and Express API workspaces; database access, authentication, and financial
features are intentionally deferred.

## Requirements

- Node.js 22.12 or newer (or a supported LTS compatible with the installed Vite)
- npm

## Getting started

From the repository root, install all workspace dependencies:

```powershell
npm install
```

Copy `server/.env.example` to `server/.env` and set local values as needed. The
development environment file is ignored by Git.

Run both development servers:

```powershell
npm run dev
```

- Frontend: <http://localhost:5173>
- API health check: <http://localhost:5000/api/health>

The health endpoint does not require MongoDB. Database connection, authentication,
and application features are outside Phase 1.
