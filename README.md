# ExpenseIQ – Expense Management System

A full-stack expense management application built using the **MERN stack**, with AI-assisted development using **Code0 in Visual Studio Code**.

ExpenseIQ helps users manage personal finances through transaction tracking, monthly budgeting, and dashboard-based financial insights.

## Project Overview

ExpenseIQ is designed to simplify personal expense management by providing a centralised platform to record transactions, organise expenses, monitor budgets, and understand spending patterns.

The application follows a client-server architecture, with a React frontend communicating with REST APIs developed using Node.js and Express.js. MongoDB is used for persistent data storage.

**Development approach:** Built with Code0-assisted development, followed by manual code review, debugging, testing, and validation.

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

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- Health Check: `http://localhost:5000/api/health`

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

Testing focuses on authentication, API behaviour, transaction operations, budget calculations, validation, and access control.

## AI-Assisted Development – Code0

**Code0 VS Code Extension** was used as an AI-assisted development tool throughout the ExpenseIQ development process.

Code0 supported development activities involving application understanding, component implementation, API development, debugging, refactoring, and testing.

The development process followed an AI-assisted engineering workflow:

1. Analyse the requirement and define the implementation approach.
2. Use Code0 to assist with development tasks.
3. Review generated or suggested code.
4. Validate implementation behaviour independently.
5. Run tests, identify issues, and verify fixes.

### Code0 Development Activities

The following activities document the intended areas of Code0-assisted work. Retain and describe only the activities that accurately reflect your actual Code0 usage.

| Development Activity | How Code0 Assisted | Independent Verification |
|---|---|---|
| Application understanding and architecture | Assisted in understanding the project structure and identifying the responsibilities of frontend and backend modules. | Reviewed the repository structure and application data flow. |
| React component development | Assisted with frontend component implementation and UI improvements. | Ran frontend linting and production build checks. |
| Backend API development | Assisted with Express API implementation and integration with MongoDB. | Tested API workflows and database operations. |
| Debugging and refactoring | Helped identify potential issues and improve implementation quality. | Reproduced issues, reviewed changes, and validated fixes. |
| Testing and validation | Assisted in identifying test scenarios and reviewing application behaviour. | Executed automated tests and checked critical application workflows. |

**Development principle:** Code0 was used as a development assistant, not as a substitute for engineering understanding. Implementation decisions, code review, debugging, and final validation remain part of the developer's responsibility.

## Known Limitations

- The application is intended for personal expense management rather than enterprise accounting.
- JWT logout removes the client-side session token; previously issued tokens remain valid until expiration.
- The default in-memory rate limiter store is not intended for distributed multi-instance deployments without shared storage.
- Production deployment and infrastructure configuration are separate from the local development setup.

## Future Improvements

- Export transactions as CSV or PDF.
- Add recurring transaction support.
- Introduce advanced financial analytics.
- Add configurable notification and budget alerts.
- Support multiple currencies.
- Introduce shared rate-limiting storage for distributed deployments.

## Screenshots and Demonstration

Add application screenshots or a short demonstration video here.

Suggested screenshots:
- Dashboard
- Transaction management
- Budget management
- Authentication screens

## Repository

**GitHub:** https://github.com/kibu12/ExpenseIQ

---

## Author

**Kirubashankar V**

GitHub: https://github.com/kibu12

Portfolio: https://kirubashankar.vercel.app/

---

*Developed as part of the Software Developer Intern technical assessment for Frigga Cloud Labs.*

**Built with the MERN stack and Code0-assisted development.**
