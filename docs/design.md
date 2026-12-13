# Domain Design — Event Ticket Booking System

## 1. Documented Design Decisions

1. **Roles & Admin creation:** Users register as `USER` only (`POST /api/auth/register` ignores/rejects privilege escalation). `ADMIN` accounts are created via a database seed script (or env-configured seed credentials).
2. **Admins cannot book tickets:** `POST /api/events/:id/book` returns `403 FORBIDDEN` for `ADMIN` users, and the UI hides the Book button for admins.
3. **Admin "My Bookings":** `GET /api/bookings/me` returns `200` with `{ bookings: [] }` for admins (and all bookings owned by the caller for users).
4. **Upcoming definition:** An event is upcoming when `startsAt >= now` (UTC timestamp comparison using an injectable clock).
5. **Creating past events:** Admins may create events with a past `startsAt` timestamp (`POST /api/events`), while booking past events (`startsAt <= now`) is strictly forbidden. This keeps testing and historical scenarios straightforward.
6. **Event categories:** Fixed set: `concert`, `conference`, `sports`, `theatre`.
7. **Event code normalization:** `code` is trimmed and uppercased before uniqueness checks and persistence (e.g. `" conf-1 "` -> `"CONF-1"`), so uniqueness is case-insensitive.
8. **Seat management:**
   - Creation (`POST /api/events`) and update (`PUT /api/events/:id`) require `seatsAvailable` to be a whole integer `>= 0` (`seatsAvailable` represents remaining available seats, not historical total capacity).
   - `POST /api/events/:id/add-seats` requires `seats` to be a whole integer `>= 1` and atomically increments `seatsAvailable`.
9. **Deleting events:** Blocked with `409 EVENT_HAS_BOOKINGS` if at least one `CONFIRMED` booking exists. If only `CANCELLED` bookings exist (or none), cancelled bookings and the event are deleted together in a transaction.
10. **Currency & rounding:** All prices (`ticketPricePaise`, `totalPricePaise`) are stored and transferred in the API as positive integer **paise** (`100` paise = `₹1`) to eliminate floating-point rounding errors, and formatted in `₹` in the UI.
11. **Search behavior:** `GET /api/events/search` combines all provided query filters with `AND`. `name` and `venue` use case-insensitive partial matching (`ILIKE` / Prisma `contains` insensitive).
12. **Pagination:** Out of scope (all matching records returned, sorted deterministically).

---

## 2. Domain Entities & Fields

### `User`
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | Primary key |
| `name` | `String` | Trimmed, non-empty |
| `email` | `String` | Unique, trimmed, lowercased |
| `passwordHash` | `String` | Bcrypt hash (never returned in API responses) |
| `role` | `Role` (`USER` \| `ADMIN`) | Default `USER` |
| `createdAt` | `DateTime (timestamptz)` | UTC |
| `updatedAt` | `DateTime (timestamptz)` | UTC |

### `Event`
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | Primary key |
| `code` | `String` | Unique, trimmed, uppercase |
| `name` | `String` | Trimmed, non-empty |
| `venue` | `String` | Trimmed, non-empty |
| `category` | `EventCategory` | `concert` \| `conference` \| `sports` \| `theatre` |
| `startsAt` | `DateTime (timestamptz)` | UTC start date and time; indexed |
| `ticketPricePaise` | `Int` | DB check: `> 0` |
| `seatsAvailable` | `Int` | DB check: `>= 0` |
| `createdAt` | `DateTime (timestamptz)` | UTC |
| `updatedAt` | `DateTime (timestamptz)` | UTC |

### `Booking`
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `id` | `UUID` | Primary key |
| `userId` | `UUID` | Foreign key -> `User.id`; indexed |
| `eventId` | `UUID` | Foreign key -> `Event.id`; indexed |
| `tickets` | `Int` | DB check: `>= 1` |
| `totalPricePaise` | `Int` | Snapshot `ticketPricePaise * tickets`; DB check: `> 0` |
| `status` | `BookingStatus` | `CONFIRMED` \| `CANCELLED` (default `CONFIRMED`) |
| `bookedAt` | `DateTime (timestamptz)` | UTC |
| `cancelledAt` | `DateTime (timestamptz)?` | Null until cancelled |

---

## 3. Business Rules Matrix (Test Plan)

| Business Rule | Enforced In | Planned Test Coverage |
| --- | --- | --- |
| Unique user email (case-insensitive) | Service + DB unique index (`User.email`) | Register rejects duplicate email with `409 EMAIL_TAKEN` |
| Protected endpoints require valid JWT | Auth middleware | Missing, malformed, or expired token returns `401 UNAUTHENTICATED` |
| Admin-only endpoints reject normal users | Role guard middleware | `USER` gets `403 FORBIDDEN` on create/update/delete event and `add-seats` |
| Unique event code on create & update | Domain normalization + Service + DB unique index (`Event.code`) | Create with existing code (even different case) returns `409 EVENT_CODE_TAKEN`; update to another event's code returns `409`; update keeping own code succeeds |
| Ticket count must be whole integer `>= 1` | Zod schema + Pure domain rule | `0`, `-1`, `1.5`, `"two"`, missing return `400 VALIDATION_ERROR` and seats stay unchanged |
| Ticket count cannot exceed available seats | Pure domain rule + Atomic conditional DB update (`seatsAvailable >= tickets`) + DB check (`>= 0`) | Exceeding available seats returns `409 NOT_ENOUGH_SEATS` and seats stay unchanged; concurrent requests cannot oversell |
| Past events cannot be booked | Pure domain rule (`startsAt > now`) + Service (injectable clock) | Event with `startsAt <= now` returns `409 EVENT_ALREADY_STARTED` and seats stay unchanged |
| Admin cannot book tickets | Role check in booking service | Admin calling `/book` gets `403 FORBIDDEN` |
| Price snapshot on booking | Service calculation (`ticketPricePaise * tickets`) persisted in `Booking` | Updating `Event.ticketPricePaise` later leaves existing booking `totalPricePaise` unchanged |
| Booking record completeness | Service + Repository | Stores `userId`, `eventId`, `tickets`, `totalPricePaise`, `bookedAt`, `status = CONFIRMED` |
| `add-seats` requires whole integer `>= 1` | Zod schema + Service atomic increment | `0`, `-5`, `2.5` return `400 VALIDATION_ERROR`; valid amount increments `seatsAvailable` |
| Cancel ownership check | Pure domain rule + Service | Non-owner receives `403 FORBIDDEN` and booking/seats stay unchanged |
| Cancel only before event starts | Pure domain rule (`startsAt > now`) + Service | Cancelling at/after `startsAt` returns `409 EVENT_ALREADY_STARTED` |
| Cannot cancel twice; returns seats | Pure domain rule + Atomic conditional update (`status = CONFIRMED`) + DB transaction | Second cancel returns `409 BOOKING_ALREADY_CANCELLED`; concurrent cancels cannot double-return seats; valid cancel marks `CANCELLED` + sets `cancelledAt` + restores seats |
| Delete event blocked if confirmed bookings exist | Service + Transaction | Confirmed booking present -> `409 EVENT_HAS_BOOKINGS`; no confirmed bookings -> deletes cancelled bookings & event |
| Search filters & range validation | Zod query schema + Repository query builder | Single filters, combined filters, empty matches, and `from > to` / `minPrice > maxPrice` -> `400 VALIDATION_ERROR` |

---

## 4. API Endpoint Contracts

All endpoints except `/api/health`, `/api/auth/register`, and `/api/auth/login` require `Authorization: Bearer <jwt>`.

| Method & Path | Auth | Request | Success | Errors (`status` / `code`) |
| --- | --- | --- | --- | --- |
| `GET /api/health` | Public | — | `200` `{ status: "ok", database: "up" }` | `503` (DB down body) |
| `POST /api/auth/register` | Public | `{ name, email, password }` | `201` `{ token, user }` | `400 VALIDATION_ERROR`, `409 EMAIL_TAKEN` |
| `POST /api/auth/login` | Public | `{ email, password }` | `200` `{ token, user }` | `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS` |
| `POST /api/events` | Admin | `{ code, name, venue, category, startsAt, ticketPricePaise, seatsAvailable }` | `201` `{ event }` | `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `409 EVENT_CODE_TAKEN` |
| `GET /api/events` | User / Admin | — | `200` `{ events }` (upcoming, sorted by `startsAt` asc) | `401 UNAUTHENTICATED` |
| `GET /api/events/search` | User / Admin | Query: `name?`, `venue?`, `category?`, `from?`, `to?`, `minPrice?`, `maxPrice?` | `200` `{ events }` | `401 UNAUTHENTICATED`, `400 VALIDATION_ERROR` |
| `PUT /api/events/:id` | Admin | `{ code, name, venue, category, startsAt, ticketPricePaise, seatsAvailable }` | `200` `{ event }` | `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `404 EVENT_NOT_FOUND`, `409 EVENT_CODE_TAKEN` |
| `DELETE /api/events/:id` | Admin | — | `200` `{ message }` | `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `404 EVENT_NOT_FOUND`, `409 EVENT_HAS_BOOKINGS` |
| `POST /api/events/:id/add-seats` | Admin | `{ seats }` (`int >= 1`) | `200` `{ event }` | `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `404 EVENT_NOT_FOUND` |
| `POST /api/events/:id/book` | User only | `{ tickets }` (`int >= 1`) | `201` `{ booking }` | `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `404 EVENT_NOT_FOUND`, `409 EVENT_ALREADY_STARTED`, `409 NOT_ENOUGH_SEATS` |
| `GET /api/bookings/me` | User / Admin | — | `200` `{ bookings }` | `401 UNAUTHENTICATED` |
| `POST /api/bookings/:id/cancel` | Owner | — | `200` `{ booking }` | `401 UNAUTHENTICATED`, `403 FORBIDDEN`, `400 VALIDATION_ERROR`, `404 BOOKING_NOT_FOUND`, `409 EVENT_ALREADY_STARTED`, `409 BOOKING_ALREADY_CANCELLED` |

---

## 5. Error Catalog

All errors use `{ "error": { "code": "...", "message": "...", "details"?: [...] } }`:

| HTTP Status | Code | When Used |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Zod body/query/param validation failure (e.g. invalid ticket count, invalid UUID, `from > to`) |
| `400` | `INVALID_JSON` | Malformed JSON body |
| `401` | `UNAUTHENTICATED` | Missing, malformed, or expired Bearer token |
| `401` | `INVALID_CREDENTIALS` | Wrong email or password at login |
| `403` | `FORBIDDEN` | Insufficient role (non-admin on admin route, admin on `/book`) or non-owner cancelling booking |
| `404` | `NOT_FOUND` | Unknown route |
| `404` | `EVENT_NOT_FOUND` | Event ID does not exist |
| `404` | `BOOKING_NOT_FOUND` | Booking ID does not exist |
| `409` | `EMAIL_TAKEN` | Email already registered |
| `409` | `EVENT_CODE_TAKEN` | Event code already exists on create or another event's code on update |
| `409` | `NOT_ENOUGH_SEATS` | Requested tickets exceed `seatsAvailable` |
| `409` | `EVENT_ALREADY_STARTED` | Booking or cancelling at/after `startsAt` |
| `409` | `BOOKING_ALREADY_CANCELLED` | Attempting to cancel an already cancelled booking |
| `409` | `EVENT_HAS_BOOKINGS` | Deleting an event that still has `CONFIRMED` bookings |
| `500` | `INTERNAL_ERROR` | Unexpected unhandled error (no internal details exposed) |

---

## 6. Layering Conventions & Module Structure

Dependency direction flows strictly inward: **routes -> services -> domain + repository interfaces** (with Prisma implementations injected at the composition root).

- **Routes (`*.routes.ts`):** HTTP parsing, Zod schema validation, calling the service, formatting HTTP status and JSON response. No business logic, no Prisma imports.
- **Services (`*.service.ts`):** Use-case orchestration, authorization/ownership rules, invoking pure domain checks, coordinating repository transactions, using injected `Clock` (`now()`).
- **Repositories (`*.repository.ts`):** Interfaces plus Prisma implementations handling SQL/transactions/atomic conditional updates. No HTTP concepts.
- **Domain (`*.domain.ts`):** Pure TypeScript functions for business invariants (ticket count validation, booking eligibility, price snapshot math, cancellation eligibility, code normalization). Zero framework or DB imports; `now: Date` passed explicitly.

```text
backend/src/
├── config/          # Env loader
├── errors/          # AppError
├── health/          # DatabaseChecker
├── lib/             # Prisma singleton, Clock abstraction, password/JWT helpers
├── middleware/      # authMiddleware, requireRole, errorHandler
├── modules/
│   ├── auth/        # auth.schemas.ts, auth.service.ts, auth.repository.ts, auth.routes.ts
│   ├── events/      # events.domain.ts, events.schemas.ts, events.service.ts, events.repository.ts, events.routes.ts
│   └── bookings/    # bookings.domain.ts, bookings.schemas.ts, bookings.service.ts, bookings.repository.ts, bookings.routes.ts
├── routes/          # Top-level router wiring + health route
├── app.ts           # Express app factory (receives dependencies)
└── server.ts        # Composition root (reads env, creates Prisma/Clock/services, starts server)
```