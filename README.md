# ExpenseIQ – Expense Management System

A full-stack personal expense management application built using the **MERN stack**, with AI-assisted development using **Code0 in Visual Studio Code**.

ExpenseIQ helps users manage personal finances through transaction tracking, monthly budgeting, and dashboard-based financial insights.

## Project Overview

ExpenseIQ is designed to simplify personal expense management by providing a centralised platform to record transactions, organise expenses, monitor budgets, and understand spending patterns.

The application follows a client-server architecture, with a React frontend communicating with REST APIs developed using Node.js and Express.js. MongoDB is used for persistent data storage.

**Development approach:** Developed using Code0-assisted software development, supported by code review, debugging, automated testing, and independent validation.

## Features

### Authentication
- User registration and login.
- JWT-based authentication.
- Protected application routes.
- User-specific data access.

### Dashboard
- Financial overview and insights.
- Transaction summaries.
- Budget utilisation tracking.
- Visual representation of financial activity.

### Transaction Management
- Create, read, update, and delete transactions.
- Filter and search transactions.
- Pagination for transaction records.
- INR currency formatting.

### Budget Management
- Create and manage monthly budgets.
- Track spending against allocated budgets.
- Monitor budget utilisation.
- Handle monetary values using integer paise to avoid floating-point precision issues.

### Security and Validation
- Password hashing.
- JWT authentication and protected API endpoints.
- Request validation.
- Rate limiting for authentication endpoints.
- User-level data access restrictions.
- Centralised error handling and security middleware.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS 4 |
| Backend | Node.js, Express.js 5 |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| HTTP Client | Axios |
| Testing | Node.js Test Runner |
| Code Quality | ESLint |
| AI Development | Code0 VS Code Extension |
| Version Control | Git and GitHub |

## Application Architecture

```text
                ExpenseIQ
                    |
          React Frontend (Vite)
                    |
              Axios Client
                    |
             REST API Layer
                    |
           Node.js + Express
                    |
        Authentication Middleware
                    |
          Validation and Controllers
                    |
              Mongoose ODM
                    |
               MongoDB
```

The frontend handles user interaction and presentation. The backend manages authentication, business logic, validation, and database operations.

## Project Structure

```text
ExpenseIQ/
│
├── client/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   └── ...
│   ├── package.json
│   └── .env.example
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   └── ...
│   ├── package.json
│   └── .env.example
│
├── package.json
├── package-lock.json
└── README.md
```

## Installation and Setup

### Prerequisites

- Node.js 22.12 or newer
- npm
- MongoDB Atlas account or local MongoDB instance
- Git

### 1. Clone the repository

```bash
git clone https://github.com/kibu12/ExpenseIQ.git
cd ExpenseIQ
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create a `.env` file inside the `server` directory using `server/.env.example` as a reference.

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret_at_least_32_bytes
JWT_EXPIRES_IN=1d
CLIENT_URL=http://localhost:5173
```

Create a `.env` file inside the `client` directory using `client/.env.example`:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Replace the placeholder values with your own configuration. Never commit actual credentials or secret keys.

### 4. Run the application

Start the backend:

```bash
npm run dev --workspace=server
```

Start the frontend in another terminal:

```bash
npm run dev --workspace=client
```

The application will be available at:

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |
| API Health Check | http://localhost:5000/api/health |

## Testing and Quality Assurance

The project includes automated tests and validation workflows.

Run backend tests:

```bash
npm test --workspace=server
```

Run frontend tests:

```bash
npm test --workspace=client
```

Run frontend linting:

```bash
npm run lint --workspace=client
```

Build the frontend:

```bash
npm run build --workspace=client
```

Testing covers application functionality, including authentication, transaction operations, budget calculations, validation, and access control.

## AI-Assisted Development – Code0

**Code0 VS Code Extension** was used as an AI-assisted development tool during the development of ExpenseIQ.

Code0 supported different stages of the development lifecycle, including application understanding, frontend implementation, backend development, debugging, refactoring, and testing.

The following activities describe how Code0 contributed to the development process and how the implementation was independently reviewed and validated.

### 1. Application Architecture and Codebase Understanding

**Objective:** Understand the application structure and the interaction between its components.

- **How Code0 helped:** Assisted in analysing the MERN application structure and understanding the responsibilities of the React frontend, Express backend, API routes, and MongoDB models.
- **Independent verification:** Reviewed the source code, traced frontend API requests, and examined the backend routes and database models.
- **Final outcome:** Established a clear understanding of the application's architecture and the data flow between frontend, backend, and database.

### 2. React Frontend Development

**Objective:** Develop the user interface for expense and budget management.

- **How Code0 helped:** Assisted with React component development, UI implementation, and improvements to dashboard, transaction management, and budget management interfaces.
- **Independent verification:** Reviewed component behaviour, executed ESLint, and ran the Vite production build.
- **Final outcome:** Developed a responsive application interface supporting financial insights, transaction operations, budget tracking, filtering, and pagination.

### 3. Backend API Development and MongoDB Integration

**Objective:** Implement backend functionality and connect the application to MongoDB.

- **How Code0 helped:** Assisted with Express API implementation, request handling, backend logic, and understanding MongoDB integration through Mongoose.
- **Independent verification:** Reviewed API routes, tested authentication and CRUD workflows, and checked database persistence and user-specific data access.
- **Final outcome:** Implemented REST API functionality for authentication, transactions, and monthly budget management with MongoDB persistence.

### 4. Debugging and Security Improvements

**Objective:** Identify application issues and improve reliability.

- **How Code0 helped:** Assisted in analysing implementation issues, reviewing application logic, and identifying potential improvements in authentication, transaction handling, and budget calculations.
- **Independent verification:** Reviewed the relevant code changes and tested affected workflows, including authentication rate limiting, duplicate transaction submissions, and budget calculations.
- **Final outcome:** Addressed identified issues involving authentication rate limiting, duplicate transaction submissions, and budget calculation and display handling.

### 5. Testing and Application Validation

**Objective:** Verify the application's major workflows and implementation quality.

- **How Code0 helped:** Assisted with reviewing test scenarios, identifying potential edge cases, and analysing application behaviour.
- **Independent verification:** Executed backend and frontend automated test suites, frontend linting, and the production build. Reviewed important authentication, transaction, and budget workflows.
- **Final outcome:** Completed application verification through automated tests, code-quality checks, and production build validation.

### Development Workflow

The development process followed an AI-assisted engineering workflow:

1. Analyse the requirement and understand the existing codebase.
2. Use Code0 to assist with the relevant development task.
3. Review and adapt generated suggestions.
4. Execute the application and verify the implementation.
5. Run relevant tests and validate the final behaviour.

**Engineering responsibility:** Code0 was used as a development assistant. Final implementation decisions, code review, debugging, and validation remained the developer's responsibility.

## Known Limitations

- The application is intended for personal expense management rather than enterprise accounting.
- JWT logout removes the client-side session token; previously issued tokens remain valid until expiration.
- The default in-memory rate limiter store is not intended for distributed multi-instance deployments without shared storage.
- Production deployment and infrastructure configuration are separate from the local development setup.

## Future Improvements

- Export transactions as CSV or PDF.
- Add recurring transaction support.
- Introduce advanced financial analytics.
- Add configurable notifications and budget alerts.
- Support multiple currencies.
- Introduce shared rate-limiting storage for distributed deployments.

## Screenshots and Demonstration

Screenshots of the following application workflows can be included to demonstrate the implementation:

- Dashboard and financial insights.
- Transaction management.
- Monthly budget management.
- Authentication screens.

## Repository

**GitHub:** https://github.com/kibu12/ExpenseIQ

## Author

**Kirubashankar V**

- GitHub: https://github.com/kibu12
- Portfolio: https://kirubashankar.vercel.app/

---

*Developed as part of the Software Developer Intern technical assessment for Frigga Cloud Labs.*

**Built using the MERN stack with Code0-assisted development.**
