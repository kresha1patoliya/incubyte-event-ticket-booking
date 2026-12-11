# Event Ticket Booking System

A full-stack Event Ticket Booking System built for the **Incubyte Software Craftsperson Apprenticeship Assessment (TDD Kata)** using Test-Driven Development (Red-Green-Refactor), clean SOLID architecture, and transparent AI-assisted workflows.

> **Current Stage:** Phase 5 complete — Full-stack Event Ticket Booking System implemented end-to-end (Backend REST APIs + React/Tailwind SPA), verified with unit/integration/UI tests, live Chromium browser E2E checks, and GitHub Actions CI. Final test report & submission polish follow in Phase 6.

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

### Public & Auth
- `GET /api/health` (Public) — Health and database connectivity check
- `POST /api/auth/register` (Public) — Register a standard `USER` account (`{ name, email, password }`), hashes password with bcrypt, prevents self-assigned admin roles, returns sanitized user and JWT
- `POST /api/auth/login` (Public) — Authenticate with `{ email, password }` and issue JWT (`sub`, `email`, `role`)

### Events (JWT Protected)
- `POST /api/events` (**Admin only**) — Create an event (`eventCode` normalized & unique, future `dateTime`, 2-decimal `ticketPrice` stored in integer minor units, non-negative integer `seatsAvailable`)
- `GET /api/events` (Authenticated) — List all upcoming events ordered chronologically by `dateTime`
- `GET /api/events/search` (Authenticated) — Filter upcoming events by `name`, `venue`, `category` (case-insensitive), inclusive `startDate`/`endDate`, and inclusive `minPrice`/`maxPrice`
- `PUT /api/events/:id` (**Admin only**) — Update event details with duplicate `eventCode` and future-date validation
- `DELETE /api/events/:id` (**Admin only**) — Delete an event, returning `409 Conflict` when existing bookings reference it

### Bookings & Seat Management (JWT Protected)
- `POST /api/events/:id/book` (Authenticated) — Atomically book `{ tickets }` for an upcoming event, compute snapshot `totalPrice` in minor units, and decrement `seatsAvailable`
- `POST /api/events/:id/add-seats` (**Admin only**) — Atomically add `{ seats }` to an event's `seatsAvailable`
- `GET /api/bookings/me` (Authenticated) — List the logged-in user's booking history with event metadata and status (`confirmed` | `cancelled`)
- `POST /api/bookings/:id/cancel` (Booking owner only) — Atomically cancel a booking before event start (`409` on duplicate cancel, `403` for non-owners, `400` after event start) and restore `seatsAvailable`

---

## Screenshots

### Sign In & Authentication
![Sign In Page](docs/screenshots/login.png)

### Upcoming Events Dashboard & Multi-Filter Search
![Upcoming Events Dashboard](docs/screenshots/events-dashboard.png)

### Event Booking Modal & Live Total Calculation
![Booking Modal](docs/screenshots/booking-modal.png)

### My Bookings & Cancellation
![My Bookings Page](docs/screenshots/my-bookings.png)

### Admin Dashboard (Create, Edit, Add Seats, Delete)
![Admin Dashboard](docs/screenshots/admin-dashboard.png)

### Mobile Responsive Layout
![Mobile Responsive View](docs/screenshots/mobile-view.png)

---

## Design Decisions & Ambiguity Resolutions

See [docs/design-decisions.md](docs/design-decisions.md) for documented architectural choices and ambiguity resolutions prior to feature implementation.

---

## My AI Usage

- **AI Tools Used**:
  - **Antigravity** (AI coding assistant for architecture planning, TDD implementation, test verification, and repository/CI workflows).
  - **ChatGPT** (external AI guidance used by the candidate for high-level phase structuring, review checklists, and prompt formulation).
- **How They Were Used**:
  - Analyzed the assessment requirements, API contracts, edge cases, and ambiguities before writing code.
  - Used ChatGPT externally to structure phase-by-phase review gates and quality checklists, and used Antigravity to inspect the codebase, write failing tests first, implement modular Express/Prisma layers, and verify CI runs.
  - Followed strict Red-Green-Refactor TDD across Phase 2 (Authentication & RBAC), Phase 3 (Events CRUD & Search, minor-unit money conversion, case-insensitive filtering, booking-safe deletion checks), Phase 4 (Atomic transactional booking/cancellation, concurrency race-condition protection, seat restoration, and ownership enforcement), and Phase 5 (React + Tailwind frontend components, protected routes, live price calculation, booking cancellation confirmation, and Admin Dashboard UI tested with Vitest + React Testing Library and verified end-to-end in a live browser).
  - All generated code, tests, coverage reports, and edge-case validations were verified locally and in GitHub Actions before committing.
- **Reflection**: Combining external structured planning with test-first Red-Green-Refactor execution kept AI usage transparent, disciplined, and easy to explain—every business rule is backed by an explicit failing-then-passing test against a real persistent SQLite database. *(This section will continue to be updated as remaining phases are implemented.)*
- **Raw Session History**: Raw Antigravity session logs are stored unedited (with only personal email and local machine user paths redacted) in `prompts/`. External ChatGPT prompt logs will also be added to `prompts/` if exported prior to final submission.
