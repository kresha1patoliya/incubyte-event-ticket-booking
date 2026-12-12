# Event Ticket Booking System (`EventPass`)

A full-stack **Event Ticket Booking System** built for the **Incubyte Software Craftsperson Apprenticeship Assessment (TDD Kata)** using strict **Red-Green-Refactor Test-Driven Development**, clean **SOLID** architecture, persistent **SQLite** storage via **Prisma ORM**, and a responsive **React + Tailwind CSS** Single-Page Application.

---

## Overview & Key Features

### Standard User Capabilities
- **Authentication**: Register a standard `USER` account (`bcryptjs` password hashing) and sign in with JWT session persistence (`localStorage` + automatic expiration handling).
- **Upcoming Events & Hero Showcase**: Features a full-width purple/indigo Hero Banner (`Discover. Book. Experience.`) with real-data live statistics (available events, open seats, categories, lowest INR ticket price), 9 interactive category filter pills with Lucide icons, and responsive 4-column event cards displaying local cover artwork, INR (`₹`) pricing, seat availability indicators, `View Details`, and `Book Now`.
- **Multi-Filter Search**: Filter upcoming events by category pill or dropdown, event name, venue, date range, and INR price range with instant result counts, empty-state Reset CTA, and backend validation.
- **Event Details & Booking**: Inspect full event details, preview live total INR price calculation, and reserve tickets (`Book Now` automatically disables as `Sold Out` or `Started` when unavailable).
- **My Bookings & Cancellation**: View summary reservation metrics (total bookings, confirmed count, tickets reserved, confirmed spend in INR), inspect booking cards, and cancel eligible upcoming bookings with confirmation, automatically restoring seats.

### Administrator Capabilities
- **Role-Protected Admin Dashboard**: Accessible only to `ADMIN` users provisioned via secure environment-based seeding, with live backend-computed inventory stats (`Total Events`, `Seats Open`, `Sold Out`, `Average Price`).
- **Event Management**: Create events (with normalized unique `eventCode`, future `dateTime`, 2-decimal INR pricing stored in integer minor units / paise), edit event details, view event details, add additional seats (`add-seats`), and delete unbooked events (deletion is safely blocked with `409 Conflict` when bookings exist).

---

## Technology Stack

- **Backend**: Node.js (`v22+` LTS, tested on `v26.15.0`), TypeScript, Express 5, Zod, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`
- **Database & ORM**: Prisma ORM (`v6`) + persistent SQLite (`dev.db` / `test.db`)
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7
- **Testing & Coverage**: Vitest 5, Supertest, React Testing Library, `@vitest/coverage-v8`
- **Linting & CI**: ESLint 10, TypeScript `tsc`, GitHub Actions CI

---

## Architecture & SOLID Design

### Backend (`backend/src/`)
Follows a clean layered architecture separating transport, domain rules, and persistence:
- **Routes & Controllers** (`routes/`, `controllers/`): Parse and validate HTTP inputs/queries with Zod and map requests to service calls without embedding business rules.
- **Services** (`services/`): Pure business orchestration (`AuthService`, `EventService`, `BookingService`) depending on repository/hashing/token abstractions (`IUserRepository`, `IEventRepository`, `IBookingRepository`, `IPasswordHasher`, `ITokenService`) for Dependency Inversion.
- **Repositories & Transactions** (`repositories/`, `infrastructure/`): Prisma-backed implementations using atomic conditional updates inside `prisma.$transaction` (with `connection_limit=1` for SQLite write serialization and transient lock retry) to prevent overselling or double-cancellation under concurrent requests.
- **Domain & Middleware** (`domain/`, `middlewares/`): Typed error hierarchy (`ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`), minor-unit integer cent conversions (`money.ts`), centralized `errorHandler`, and JWT/RBAC middlewares (`authenticate`, `requireRole`).

### Frontend (`frontend/src/`)
- **Typed API Client** (`services/apiClient.ts`): Central `fetch` wrapper attaching Bearer tokens, mapping backend errors, and triggering logout on `401 Unauthorized`.
- **Auth Session Context** (`context/AuthContext.tsx`): Manages authenticated user state, `localStorage` persistence, and client-side JWT expiration checks.
- **Reusable Accessible UI** (`components/`, `pages/`, `utils/`): Shared `Modal`, `ConfirmDialog`, `EventCoverImage`, `CategoryIcon`, `EventDetailsModal`, `BookingModal`, `EventFormModal`, `AddSeatsModal`, `ProtectedRoute`, and responsive `Navbar` with user profile avatar and `lucide-react` icons.

---

## Project Folder Structure

```text
.
├── .github/workflows/ci.yml       # Automated lint, typecheck, test+coverage, and build
├── backend/
│   ├── prisma/
│   │   ├── migrations/            # Prisma SQLite migrations
│   │   ├── schema.prisma          # User, Event, Booking relational schema
│   │   ├── seed.ts                # Environment-driven ADMIN seed script
│   │   └── seedDemoEvents.ts      # Idempotent 12 fictional demo events seed script
│   ├── src/
│   │   ├── config/                # Runtime environment validation (Zod)
│   │   ├── controllers/           # HTTP request parsing & responses
│   │   ├── domain/                # Errors, domain types, minor-unit money helpers
│   │   ├── infrastructure/        # Prisma client & SQLite transaction retry helper
│   │   ├── middlewares/           # JWT auth, RBAC, and centralized error handling
│   │   ├── repositories/          # Repository interfaces & Prisma implementations
│   │   ├── routes/                # Express routers (/api/auth, /api/events, /api/bookings)
│   │   ├── services/              # Auth, Event, Booking, PasswordHasher, Token services
│   │   ├── app.ts                 # Express app factory
│   │   └── server.ts              # HTTP entry point
│   └── tests/                     # 15 Vitest + Supertest integration/unit test files
├── frontend/
│   ├── public/images/             # Original local hero & category cover images
│   ├── src/
│   │   ├── components/            # Navbar, EventCoverImage, CategoryIcon, reusable modals
│   │   ├── context/               # AuthContext & useAuth hook
│   │   ├── pages/                 # Login, Register, Events, MyBookings, AdminDashboard
│   │   ├── services/              # Typed backend API client
│   │   ├── types/                 # API TypeScript interfaces
│   │   └── utils/                 # Formatting, category metadata, and date helpers
│   └── tests/                     # 7 Vitest + React Testing Library test files
├── docs/
│   ├── design-decisions.md        # Ambiguity resolutions & architectural justifications
│   ├── test-report.md             # Detailed test suite & v8 coverage report
│   └── screenshots/               # Verified application screenshots
├── prompts/                       # Raw AI session transcripts (per assessment policy)
└── package.json                   # Root convenience scripts
```

---

## Local Setup & Installation

### Prerequisites
- **Node.js**: v22+ LTS (tested with `v26.15.0` and `npm 11.21.3`)
- **Git**

### 1. Clone and Install Dependencies

```bash
git clone https://github.com/kresha1patoliya/incubyte-event-ticket-booking.git
cd incubyte-event-ticket-booking
npm run install:all
```

### 2. Configure Environment Variables

Never commit `.env` files. Create local `.env` files from the provided examples:

**Linux / macOS:**
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

**Windows (PowerShell):**
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Edit `backend/.env` and set secure values for:
- `DATABASE_URL="file:./dev.db"`
- `JWT_SECRET` (minimum 16 characters; use a strong random secret)
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (used only by `npm run seed`)

*(Note on Windows PowerShell: if script execution policy blocks `npm`, run `npm.cmd` and `npx.cmd`, or execute from Command Prompt / Git Bash.)*

### 3. Run Database Migrations, Seed Admin & Optional Demo Showcase Events

```bash
cd backend
npx prisma generate
npx prisma migrate deploy
npm run seed
# Optional: idempotently seed 12 fictional Ahmedabad & Gujarat demo events (preserves existing events/bookings)
npm run seed:demo
cd ..
```

Or run the demo seed script directly from the repository root (`npm run seed:demo`). It skips any existing `eventCode` entries so re-running never deletes, overwrites, or duplicates existing events or bookings.

### 4. Run the Application Locally

Start the backend (`http://localhost:4000`) and frontend (`http://localhost:5173`) in separate terminals:

```bash
# Terminal 1: Backend API
npm run dev --prefix backend

# Terminal 2: Frontend SPA
npm run dev --prefix frontend
```

Open `http://localhost:5173` in your browser.

---

## API Endpoint Documentation

All `/api/events*` and `/api/bookings*` endpoints require `Authorization: Bearer <token>`.

### Authentication & Health
| Method | Endpoint | Access | Request Body | Success Response | Error Codes |
|---|---|---|---|---|---|
| `GET` | `/api/health` | Public | — | `200 { status, database }` | `500` |
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` | `201 { user, token }` | `400`, `409` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200 { user, token }` | `400`, `401` |

### Events
| Method | Endpoint | Access | Request / Query | Success Response | Error Codes |
|---|---|---|---|---|---|
| `POST` | `/api/events` | **Admin** | `{ eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable }` | `201 { event }` | `400`, `401`, `403`, `409` |
| `GET` | `/api/events` | Auth | — | `200 { events }` | `401` |
| `GET` | `/api/events/search` | Auth | `?name=&venue=&category=&startDate=&endDate=&minPrice=&maxPrice=` | `200 { events }` | `400`, `401` |
| `PUT` | `/api/events/:id` | **Admin** | `{ eventCode, name, venue, category, dateTime, ticketPrice, seatsAvailable }` | `200 { event }` | `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/events/:id` | **Admin** | — | `200 { message }` | `401`, `403`, `404`, `409` |
| `POST` | `/api/events/:id/add-seats` | **Admin** | `{ seats }` | `200 { event }` | `400`, `401`, `403`, `404` |

### Bookings
| Method | Endpoint | Access | Request Body | Success Response | Error Codes |
|---|---|---|---|---|---|
| `POST` | `/api/events/:id/book` | Auth | `{ tickets }` | `201 { booking }` | `400`, `401`, `404` |
| `GET` | `/api/bookings/me` | Auth | — | `200 { bookings }` | `401` |
| `POST` | `/api/bookings/:id/cancel` | **Owner** | — | `200 { booking }` | `400`, `401`, `403`, `404`, `409` |

---

## Automated Testing, Coverage & CI

### Run Locally (from repository root)
```bash
npm run lint        # ESLint across backend & frontend
npm run typecheck   # TypeScript type checks across backend & frontend
npm test            # Run all 82 backend + frontend tests
npm run build       # Production TypeScript & Vite builds
npm run seed:demo   # Idempotently seed 12 fictional demo events
```

Run with coverage reports:
```bash
npm run test:coverage --prefix backend
npm run test:coverage --prefix frontend
```

### Verified Test & Coverage Results
- **Backend**: **15 test files, 61/61 tests passed** — `88.83%` statements, `76.95%` branches, `95.74%` functions, `89.02%` lines.
- **Frontend**: **7 test files, 21/21 tests passed** — `84.21%` statements, `78.44%` branches, `84.88%` functions, `86.55%` lines.
- Full suite details: [docs/test-report.md](docs/test-report.md).

### GitHub Actions CI
Every push and pull request to `main` runs [.github/workflows/ci.yml](.github/workflows/ci.yml) on `ubuntu-latest` (Node.js 26), executing `npm ci`, `prisma generate`, ESLint, `tsc`, Vitest coverage tests, and production builds for both `backend` and `frontend`.

---

## Design Decisions & Known Limitations

- **Design Decisions**: Documented in [docs/design-decisions.md](docs/design-decisions.md) (including env-based admin seeding, protected `/api/events*`, blocking event deletion when bookings exist, future-date constraints, inclusive search bounds, uppercase `eventCode` normalization, INR `₹` / integer paise minor-unit pricing, and atomic SQLite transactions).
- **Known Limitations**:
  - **SQLite single-writer pooling**: Uses `connection_limit=1` on SQLite `file:` URLs for safe concurrent transactions. For high-throughput multi-instance cloud deployments, switching `prisma/schema.prisma` to `postgresql` is recommended.
  - **Dependency Audit Note**: `frontend` has `0` npm vulnerabilities. `backend` `npm audit` reports 4 advisories in transitive CLI dependencies (`deepmerge-ts` / `effect` via `@prisma/config` in Prisma 6.19.3) whose auto-fix requires a breaking major upgrade to Prisma 7; these are build/CLI tooling dependencies rather than Express HTTP runtime handlers.

---

## Application Screenshots

### Sign In & Registration
![Login Page](docs/screenshots/login.png)
![Registration Page](docs/screenshots/register.png)

### Events Dashboard & Search Filtering
![Upcoming Events Dashboard](docs/screenshots/events-dashboard.png)
![Search and Filtering](docs/screenshots/search-filter.png)

### Ticket Booking & My Bookings
![Booking Modal](docs/screenshots/booking-modal.png)
![My Bookings Page](docs/screenshots/my-bookings.png)

### Admin Dashboard & Event Creation
![Admin Dashboard](docs/screenshots/admin-dashboard.png)
![Create Event Modal](docs/screenshots/admin-event-form.png)

### Mobile Responsive Layout
![Mobile Responsive View](docs/screenshots/mobile-view.png)

---

## My AI Usage

- **AI Tools Used**:
  - **Antigravity** (primary AI coding assistant inside the workspace for requirement analysis, TDD implementation, debugging, browser E2E verification, and CI checks).
  - **ChatGPT** (external AI guidance used by the candidate for high-level phase planning, review checklists, and prompt structuring).
- **How They Were Used**:
  - Used ChatGPT externally to organize development phases, quality gates, and assessment review checklists.
  - Used Antigravity throughout Phases 0–6, the Indian Rupee (`INR` / `₹`) localization update, and the visual platform upgrade to inspect requirements, scaffold the monorepo, write failing Red tests first across backend and frontend, implement clean SOLID services/repositories/components, generate original local category cover imagery, add idempotent demo showcase seeding, diagnose and fix a CI SQLite `Socket timeout` under concurrent transactions, audit malformed-JSON error handling, and verify Desktop/Tablet/Mobile workflows and updated screenshots in Chromium.
  - Every generated file, SQLite migration, test case, coverage report, security control, and Git commit was executed locally and manually verified in the terminal, browser, and GitHub Actions CI.
- **Reflection**: Combining structured planning with disciplined Red-Green-Refactor TDD ensured AI assistance never bypassed testing or architectural clarity—each business rule (concurrent seat safety, minor-unit pricing, RBAC, double-cancel prevention, and session expiry) was proven by a failing test before implementation.
- **Raw Session History**: Unedited Antigravity session transcripts (with only personal email, local machine user paths, and temporary local dev passwords redacted) are preserved in [prompts/](prompts/).
