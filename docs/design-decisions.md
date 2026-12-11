# Architecture & Ambiguity Resolutions

This document records design decisions made for ambiguities in the original assessment specification prior to implementing application features (Phase 2+).

## Confirmed Decisions

1. **Admin Seeding (`POST /api/auth/register` & Admin Provisioning)**
   - **Decision**: Public `POST /api/auth/register` always creates standard `USER` accounts and rejects/ignores attempts to self-assign `ADMIN`. Admin accounts are provisioned exclusively via a secure seed script (`backend/prisma/seed.ts`) reading `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from environment variables.
   - **Justification**: Prevents privilege-escalation vulnerabilities while keeping admin setup reproducible for local evaluators.

2. **Protected Events Endpoints (`GET /api/events`, `GET /api/events/search`)**
   - **Decision**: Strictly enforce JWT Bearer authentication on all `/api/events*` endpoints as specified under `Events (Protected)` in the assessment.
   - **Justification**: Matches the written API contract exactly so automated API checks receive `401 Unauthorized` when unauthenticated.

3. **Deleting Events with Existing Bookings (`DELETE /api/events/:id`)**
   - **Decision**: Prevent event deletion (`409 Conflict`) if bookings reference the event (enforced at both the service layer and via `onDelete: Restrict` in Prisma).
   - **Justification**: Preserves historical booking and financial snapshot integrity for users (`My Bookings`) instead of silently erasing records.

---

## Remaining Ambiguities — Proposed Resolutions & Justifications

4. **Creating or Updating Events with Past `dateTime`**
   - **Ambiguity**: The spec explicitly forbids booking past events and defines `GET /api/events` as returning upcoming events, but does not state whether an Admin can create or reschedule an event into the past.
   - **Proposed Resolution**: Reject `POST /api/events` if `dateTime <= now` (`400 Bad Request`), and reject `PUT /api/events/:id` if `dateTime` is changed to a past timestamp.
   - **Justification**: Prevents creation of unbookable zombie events and aligns `POST`/`PUT` behavior with the "upcoming events" domain invariant.

5. **Search Scope & Range Filter Boundaries (`GET /api/events/search`)**
   - **Ambiguity**: The spec lists filtering by `name`, `venue`, `category`, `date range`, and `price range` without specifying inclusivity or whether past events appear in search results.
   - **Proposed Resolution**:
     - Treat `startDate`/`endDate` and `minPrice`/`maxPrice` bounds as **inclusive** (`>=` and `<=`).
     - Reject invalid ranges (`minPrice > maxPrice` or `startDate > endDate`) with `400 Bad Request`.
     - Scope search results to upcoming events (`dateTime > now`) so search remains consistent with the upcoming events catalog.
     - Perform case-insensitive substring matching for `name` and `venue`, and case-insensitive exact matching for `category`.
   - **Justification**: Inclusive bounds match standard user expectations in filter UIs, explicit range validation prevents silent empty results on typos, and scoping to upcoming events matches `GET /api/events`.

6. **Event Code Uniqueness Normalization (`eventCode`)**
   - **Ambiguity**: The spec states no two events may share an `eventCode`, without specifying whitespace trimming or case sensitivity.
   - **Proposed Resolution**: Trim leading/trailing whitespace and normalize `eventCode` to uppercase (e.g., `evt-101` → `EVT-101`) before uniqueness validation and persistence. On `PUT /api/events/:id`, allow an event to keep its own `eventCode` while rejecting codes belonging to another event (`409 Conflict`).
   - **Justification**: Eliminates near-duplicate codes like `EVT-01` vs `evt-01` caused by user input differences.

7. **Monetary Precision & INR (₹) Currency Convention**
   - **Ambiguity**: The spec requires storing `totalPrice = ticketPrice at the time of booking * tickets` without specifying integer minor units vs floating-point currency or currency locale.
   - **Proposed Resolution**: Store `ticketPriceCents` and `totalPriceCents` as integer minor units (`Int`) representing Indian **paise** (1 INR = 100 paise) in SQLite/Prisma — preserving the existing schema column names for database and API contract compatibility — and convert cleanly to/from decimal INR numbers (rounded to 2 decimal places) at the API boundary, rejecting prices with more than 2 decimal places or `< 0`. Frontend currency display uses `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` (`₹`).
   - **Justification**: Avoids IEEE-754 floating-point precision drift (e.g., `19.99 * 3 = 59.97000000000001`) while keeping the JSON API ergonomic and displaying Indian Rupees (`₹`) consistently without altering numeric prices or breaking migrations.

---

## Phase 4 — Booking & Seat Management Conventions

8. **Concurrent Booking & Cancellation Atomicity**
   - **Decision**: Execute seat decrements (`WHERE id = ? AND seatsAvailable >= tickets AND dateTime > now`) and booking cancellations (`WHERE id = ? AND userId = ? AND status = 'CONFIRMED'`) as atomic conditional updates inside `prisma.$transaction`, with bounded retry on transient SQLite write-lock contention (`P2034` / busy errors).
   - **Justification**: Prevents race-condition overselling or double seat restoration under simultaneous requests in SQLite without requiring an external lock service.

9. **Double Cancellation & Booking Response Codes**
   - **Decision**: Return `201 Created` on `POST /api/events/:id/book`, `200 OK` on `POST /api/events/:id/add-seats` and `POST /api/bookings/:id/cancel`, and `409 Conflict` when attempting to cancel an already-cancelled booking. Expose lowercase status values (`"confirmed"` / `"cancelled"`) in JSON responses to match the assessment specification.
   - **Justification**: Distinguishes state conflicts (`409`) from malformed input or past-event time violations (`400`) and permission errors (`403`).
