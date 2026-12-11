# Event Ticket Booking System

A full-stack Event Ticket Booking System built for the **Incubyte Software Craftsperson Apprenticeship Assessment (TDD Kata)** using Test-Driven Development (Red-Green-Refactor), clean SOLID architecture, and transparent AI-assisted workflows.

> **Current Stage:** Phase 0 & Phase 1 foundation complete (project scaffolding, Prisma + SQLite schema and initial migration, environment-based admin seeding, Vitest + Supertest testing setup, React + Tailwind CSS starter, and GitHub Actions CI). Application features (Auth, Events CRUD/Search, Bookings, and Frontend UI) will be built next using Red-Green-Refactor TDD.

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

## Design Decisions & Ambiguity Resolutions

See [docs/design-decisions.md](docs/design-decisions.md) for documented architectural choices and ambiguity resolutions prior to feature implementation.

---

## My AI Usage

- **AI Tools Used**: Antigravity (AI coding assistant).
- **How It Was Used**:
  - Analyzed the assessment requirements, API contracts, edge cases, and ambiguities before writing code.
  - Assisted with scaffolding the initial TypeScript/Express/Prisma backend, React/Tailwind/Vite frontend, Vitest + Supertest testing setup, and GitHub Actions CI configuration.
  - All generated configurations, dependency compatibility checks, and test suites were reviewed and executed locally before committing.
- **Reflection**: Using AI for structured requirement extraction and clean boilerplate accelerated initial setup while keeping architecture decisions (SOLID boundaries, persistent SQLite testing, and non-hardcoded admin seeding) intentional and easy to reason through. *(This section will be expanded with TDD workflow reflections as feature phases progress.)*
- **Raw Session History**: Stored unedited (with only personal email and local machine user paths redacted) in `prompts/`.
