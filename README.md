# Event Ticket Booking System

A full-stack Event Ticket Booking System built for the **Incubyte Software Craftsperson Apprenticeship Assessment (TDD Kata)** using Test-Driven Development (Red-Green-Refactor), clean SOLID architecture, and transparent AI-assisted workflows.

> **Current Stage:** Phase 2 complete — Authentication and Role-Based Authorization (`POST /api/auth/register`, `POST /api/auth/login`, JWT verification, `USER`/`ADMIN` role middleware) implemented with Red-Green-Refactor TDD. Events, Bookings, and Frontend UI phases will follow next.

---

## Technology Stack

- **Backend**: Node.js (`26` LTS, `>=22.0.0`), TypeScript, Express 5, Zod, `bcryptjs`, `jsonwebtoken`
- **Database & ORM**: Prisma ORM (`v6`) + persistent SQLite (`dev.db` / `test.db`)
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router
- **Testing**: Vitest, Supertest, React Testing Library, `@vitest/coverage-v8`
- **Code Quality & CI**: ESLint, TypeScript `tsc`, GitHub Actions CI

---

## Project Structure

```text
.
├── .github/workflows/ci.yml   # Automated lint, typecheck, test+coverage, and build
├── backend/                   # Express + TypeScript + Prisma REST API
│   ├── prisma/                # Prisma schema, migrations, and secure admin seed script
│   ├── src/                   # Domain types/errors, repositories, middlewares, Express app
│   └── tests/                 # Integration/unit tests against persistent SQLite test DB
├── frontend/                  # React + TypeScript + Tailwind CSS SPA
│   ├── src/                   # Application entry & UI components
│   └── tests/                 # Component & UI behavior tests
├── docs/                      # Design decisions & ambiguity resolutions
└── prompts/                   # Raw AI session transcripts (per assessment policy)
```

---

## Local Setup Instructions

### Prerequisites

- **Node.js**: v22+ LTS (tested with Node.js `v26.15.0` and `npm 11.21.3`)
- **Git**

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/kresha1patoliya/incubyte-event-ticket-booking.git
cd incubyte-event-ticket-booking
npm run install:all
```

### 2. Configure Backend Environment

Copy `backend/.env.example` to `backend/.env` and set secure values (never commit `.env`):

```bash
cp backend/.env.example backend/.env
```

Required variables in `backend/.env`:
- `DATABASE_URL="file:./dev.db"`
- `JWT_SECRET` (at least 16 characters; use a strong random string)
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (used only by the admin seed script)

### 3. Initialize Database & Seed Admin

```bash
cd backend
npx prisma generate
npx prisma migrate dev
npm run seed
```

### 4. Configure Frontend Environment

Copy `frontend/.env.example` to `frontend/.env`:

```bash
cp frontend/.env.example frontend/.env
```

### 5. Run Locally

In separate terminals:

```bash
# Backend (http://localhost:4000)
npm run dev --prefix backend

# Frontend (http://localhost:5173)
npm run dev --prefix frontend
```

---

## Available Verification & Test Commands

From the repository root:

```bash
# Run all linters
npm run lint

# Run all TypeScript type checks
npm run typecheck

# Run all backend and frontend tests
npm test

# Build backend and frontend for production
npm run build
```

Individual workspace commands with coverage:

```bash
npm run test:coverage --prefix backend
npm run test:coverage --prefix frontend
```

---

## Implemented API Endpoints

- `GET /api/health` (Public) — Health and database connectivity check
- `POST /api/auth/register` (Public) — Register a standard `USER` account (`{ name, email, password }`), hashes password with bcrypt, ignores/blocks self-assigned admin roles, returns sanitized user and JWT
- `POST /api/auth/login` (Public) — Authenticate with `{ email, password }` and issue JWT (`sub`, `email`, `role`)

---

## Design Decisions & Ambiguity Resolutions

See [docs/design-decisions.md](docs/design-decisions.md) for documented architectural choices and ambiguity resolutions prior to feature implementation.

---

## My AI Usage

- **AI Tools Used**: Antigravity (AI coding assistant).
- **How It Was Used**:
  - Analyzed the assessment requirements, API contracts, edge cases, and ambiguities before writing code.
  - Assisted with scaffolding the initial TypeScript/Express/Prisma backend, React/Tailwind/Vite frontend, Vitest + Supertest testing setup, and GitHub Actions CI configuration.
  - Guided strict Red-Green-Refactor TDD cycles for Phase 2 authentication: writing failing Vitest/Supertest tests first for registration, login, JWT validation, and role authorization, implementing minimal passing code, and refactoring `AuthService` to depend on `IPasswordHasher` and `ITokenService` abstractions.
  - All generated code, tests, coverage results, and security checks (bcrypt hashing, privilege-escalation prevention, non-hardcoded secrets) were verified locally before committing.
- **Reflection**: Enforcing test-first Red-Green-Refactor cycles kept AI assistance disciplined—writing failing assertions before implementation prevented premature boilerplate and ensured every security edge case (expired tokens, wrong signatures, privilege escalation attempts) was explicitly tested against a persistent SQLite database. *(This section will continue to be updated as remaining phases are implemented.)*
- **Raw Session History**: Stored unedited (with only personal email and local machine user paths redacted) in `prompts/`.
