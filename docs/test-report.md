# Test Report — Event Ticket Booking System

Generated from verified local runs of Vitest + Supertest (backend) and Vitest + React Testing Library (frontend) against persistent SQLite (`test.db`), plus live Chromium E2E verification.

---

## Summary

| Suite | Runner | Test Files | Tests Passed | Statements | Branches | Functions | Lines |
|---|---|---:|---:|---:|---:|---:|---:|
| **Backend** (`backend/`) | Vitest 5.1.2 + Supertest | 15 | **61 / 61** | 88.83% | 76.95% | 95.74% | 89.02% |
| **Frontend** (`frontend/`) | Vitest 5.1.2 + RTL | 7 | **21 / 21** | 84.21% | 78.44% | 84.88% | 86.55% |
| **Total** | — | **22** | **82 / 82** | — | — | — | — |

- **ESLint**: Passed (`0` errors) across both `backend` and `frontend`.
- **TypeScript (`tsc`)**: Passed (`0` errors) across both `backend` and `frontend`.
- **Production Builds**: Passed (`tsc -p tsconfig.build.json` and `tsc -b && vite build`).

---

## Backend Test Breakdown (15 Files, 61 Tests)

| Test File | Tests | Scope Verified |
|---|---:|---|
| `tests/demoSeed.test.ts` | 2 | Idempotent seeding of 12 fictional demo events without duplicating or overwriting existing records |
| `tests/money.test.ts` | 2 | INR paise minor-unit conversion (`100` paise per INR) and rounding edge cases |
| `tests/health.test.ts` | 2 | Express `/api/health` + SQLite connectivity, env-based admin seed |
| `tests/env.test.ts` | 2 | Required `JWT_SECRET` (min 16 chars), `JWT_EXPIRES_IN`, `DATABASE_URL` |
| `tests/security.errorHandler.test.ts` | 2 | Malformed JSON body (`400 VALIDATION_ERROR`), generic `500` without stack/secret leaks |
| `tests/auth.register.test.ts` | 4 | Registration (`201`), bcrypt hashing, duplicate email (`409`), validation (`400`), privilege escalation prevention |
| `tests/auth.login.test.ts` | 5 | User & seeded Admin login (`200`), JWT claims, wrong password (`401`), nonexistent email (`401`), validation (`400`) |
| `tests/auth.middleware.test.ts` | 6 | Missing/invalid/expired JWT (`401`), valid `req.user`, `USER` blocked on admin route (`403`), `ADMIN` allowed (`200`) |
| `tests/events.create.test.ts` | 5 | Admin event creation (`201`), code/category normalization, `401`/`403`, duplicate `eventCode` (`409`), past date/price/seat validation (`400`) |
| `tests/events.read.test.ts` | 7 | Auth protection (`401`), empty list, chronological upcoming events, case-insensitive `name`/`venue`/`category`, inclusive date/price bounds, invalid/inverted ranges (`400`) |
| `tests/events.manage.test.ts` | 5 | Admin-only `PUT`/`DELETE`, keeping own `eventCode`, `404`/`409`/`400` validation, blocking delete when bookings exist (`409`) |
| `tests/events.addSeats.test.ts` | 3 | Admin `add-seats` (`200`) making sold-out events bookable, `401`/`403`/`404`/`400` |
| `tests/bookings.create.test.ts` | 7 | Atomic booking (`201`), backend minor-unit price calculation, price snapshot immutability, invalid/sold-out/past rejection, **5-way concurrent booking race condition** |
| `tests/bookings.history.test.ts` | 3 | Auth protection (`401`), empty booking history, isolated per-user booking history |
| `tests/bookings.cancel.test.ts` | 6 | Owner-only cancel (`200`) + seat restoration, non-owner/admin denied (`403`), double-cancel (`409`), started-event rollback (`400`), **3-way concurrent cancellation** |

### Backend Key Module Coverage (`@vitest/coverage-v8`)

- `src/config/env.ts`: `100%` statements / `100%` lines
- `src/domain/errors.ts` & `src/domain/money.ts`: `100%` statements / `100%` lines
- `src/routes/*.ts`: `100%` statements / `100%` lines
- `src/middlewares/errorHandler.ts`: `100%` statements / `100%` lines
- `src/services/`: `95.34%` statements / `95.34%` lines (`authService.ts` `100%`, `passwordHasher.ts` `100%`, `eventService.ts` `97.36%`, `bookingService.ts` `90%`)
- `src/controllers/`: `96.07%` statements / `96.07%` lines

---

## Frontend Test Breakdown (7 Files, 21 Tests)

| Test File | Tests | Scope Verified |
|---|---:|---|
| `tests/categories.test.ts` | 2 | 9 category filter definitions and local category cover image mapping with fallback |
| `tests/format.test.ts` | 1 | `en-IN` INR (`₹`) currency formatting via `Intl.NumberFormat` without USD conversion |
| `tests/App.test.tsx` | 1 | App shell rendering & unauthenticated redirect to `/login` |
| `tests/auth.test.tsx` | 6 | Login/register validation & API errors, session persistence, expired JWT redirect, `USER` vs `ADMIN` RBAC, Logout, mobile menu, `401` expiry handling |
| `tests/events.test.tsx` | 5 | Loading/error states, disabled `Sold Out` / `Started` buttons, `Details` modal, multi-filter search & reset, booking modal live total & seat refresh |
| `tests/bookings.test.tsx` | 3 | Loading/empty/error states, conditional `Cancel Booking` visibility, cancellation confirmation modal & status update |
| `tests/admin.test.tsx` | 3 | Admin create event modal, edit event flow, add-seats modal, delete confirmation & `409` conflict banner |

### Frontend Key Module Coverage (`@vitest/coverage-v8`)

- `src/App.tsx`: `100%` statements / `100%` lines
- `src/components/CategoryIcon.tsx`, `ConfirmDialog.tsx`, `EventDetailsModal.tsx`, `Modal.tsx`, `ProtectedRoute.tsx`: `100%` statements / `100%` lines
- `src/services/apiClient.ts`: `97.87%` statements / `100%` lines
- `src/pages/LoginPage.tsx`: `93.33%` statements / `93.33%` lines
- `src/pages/MyBookingsPage.tsx`: `89.58%` statements / `92.85%` lines
- `src/utils/categories.ts`: `91.66%` statements / `100%` lines
- `src/context/AuthContext.tsx`: `87.71%` statements / `87.03%` lines

---

## Live Browser E2E Verification

Verified end-to-end against real running Express + Prisma/SQLite + React/Vite servers (`http://localhost:5173` & `http://localhost:4000`) with **0 console errors** and **0 failed network requests**:
- Registration, invalid input validation, login, logout, and `/admin` RBAC enforcement (`Admin Access Required`).
- Admin Create, Edit, Add Seats, Details, and Delete workflows with `₹` ticket prices (`Ticket Price (₹)`).
- Multi-filter event search & reset (`Min Price (₹)` / `Max Price (₹)`), booking with live INR totals (`₹`), and `My Bookings` cancellation with seat restoration.
- Verified zero `$` currency symbols across all rendered UI views and accurate Indian Rupee formatting.
- Verified across Desktop (`1440x900`), Tablet (`768x1024`), and Mobile (`390x844`) viewports with zero navbar overlap, zero horizontal overflow, and all local hero/category images (`15 / 15`) loaded cleanly.
