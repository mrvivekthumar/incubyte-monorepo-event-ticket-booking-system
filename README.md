# Event Ticket Booking System (TDD Kata)

A full-stack **Event Ticket Booking System** built with **Test-Driven Development (Red → Green → Refactor)**, clean layered architecture, PostgreSQL transactional concurrency safety, and a responsive React + Tailwind CSS single-page application.

### Tech Stack
| Layer | Technology |
| --- | --- |
| **Backend** | Node.js `22.24.0`, TypeScript `5.9`, Express `5.3`, Zod `3.25` |
| **Database & ORM** | PostgreSQL `16` (Docker Compose), Prisma `6.19` |
| **Authentication** | JWT (`jsonwebtoken`) + `bcryptjs` password hashing |
| **Backend Testing** | Vitest `5.1`, Supertest `7.3`, `@vitest/coverage-v8` |
| **Frontend** | React `19.3`, TypeScript, Vite `8.4`, Tailwind CSS `4.3`, React Router `7.18` |
| **Frontend Testing** | Vitest, React Testing Library, `jsdom` |
| **Tooling** | `mise` (per-project Node `22.24.0`), ESLint, Prettier |
---

## Architecture & Design Decisions
Detailed entity schemas, business rules matrix, error catalog, and endpoint contracts live in [`docs/design.md`](docs/design.md).
Key design decisions:
- **Layered Backend (SOLID):** Routes (`*.routes.ts`) handle HTTP & Zod validation only; Services (`*.service.ts`) orchestrate use cases with an injected `Clock`; Domain modules (`*.domain.ts`) enforce pure invariants without DB/HTTP imports; Repositories (`*.repository.ts`) isolate Prisma and PostgreSQL transactions.
- **Role & Admin Creation:** Public registration (`POST /api/auth/register`) always assigns `USER` role. The `ADMIN` account is provisioned via the database seed script (`prisma/seed.ts`).
- **Admin Booking Policy:** `ADMIN` users receive `403 FORBIDDEN` on `POST /api/events/:id/book` (the UI displays an `Admin view` indicator instead of a Book button), and `GET /api/bookings/me` returns `{ bookings: [] }`.
- **Upcoming Events:** Defined as `startsAt >= now` (UTC timestamps via `TIMESTAMPTZ(3)` and an injectable `Clock`). Admins may create past events, while booking or cancelling at/after `startsAt` is blocked with `409 EVENT_ALREADY_STARTED`.
- **Event Codes & Categories:** Event codes are trimmed and stored uppercase for case-insensitive uniqueness on both create and update. Categories are `concert`, `conference`, `sports`, and `theatre`.
- **Currency & Price Snapshots:** All prices (`ticketPricePaise`, `totalPricePaise`) are stored as positive integer paise (`100` paise = `₹1`) to prevent floating-point rounding bugs and displayed in `₹` in the UI. Bookings snapshot `ticketPricePaise * tickets` at purchase time so later event price updates never alter past bookings.
- **Concurrency & DB Safety Nets:** Booking and cancellation execute inside PostgreSQL transactions using conditional atomic updates (`seatsAvailable >= tickets` on book; `status = 'CONFIRMED'` on cancel) backed by SQL `CHECK` constraints (`seats_available >= 0`, `tickets >= 1`, `ticket_price_paise > 0`, `total_price_paise > 0`).
- **Delete Guard:** Deleting an event with `CONFIRMED` bookings is blocked (`409 EVENT_HAS_BOOKINGS`). Events with zero confirmed bookings (or only `CANCELLED` ones) are deleted cleanly inside a transaction.
- **Search Semantics:** `GET /api/events/search` combines all supplied query params (`name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`) with `AND` and uses case-insensitive partial matching on `name` and `venue`.
---

## Prerequisites
- **Node.js `22.24.0`** (configured per-project via [`mise`](https://mise.jdx.dev/) using `mise.toml`)
- **Docker & Docker Compose** (for PostgreSQL dev and test containers)
---

## Local Setup Instructions
### 1. Clone & Install Project Runtime
```bash
mise install
```
### 2. Start PostgreSQL Databases (Docker)
Starts `postgres` on host port **`5432`** (`event_booking`) and `postgres_test` on host port **`5433`** (`event_booking_test`):
```bash
docker compose up -d
docker compose ps
```
### 3. Configure Backend
```bash
cd backend
cp .env.example .env
```
Update `backend/.env` with a local `JWT_SECRET` (at least 16 characters), and create `backend/.env.test` for the test suite:
```env
PORT=3001
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/event_booking_test?schema=public"
JWT_SECRET="local-test-jwt-secret-min-16-chars"
```
Install dependencies, generate Prisma Client, run migrations, and seed sample data:
```bash
npm install
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prisma:migrate:test
npm run prisma:seed
```
Start the backend server (default `http://localhost:3000`):
```bash
npm run dev
```
#### Seeded Demo Accounts
| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@eventbook.local` | `Admin@1234` |
| **User** | `user@eventbook.local` | `User@1234` |
*(Admin credentials can be overridden with `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env` before running `npm run prisma:seed`.)*
### 4. Configure & Start Frontend
From a second terminal at the repository root:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.
---
## API Overview
| Method & Endpoint | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | API & PostgreSQL health check |
| `POST /api/auth/register` | Public | Register a `USER` account and return JWT |
| `POST /api/auth/login` | Public | Authenticate user/admin and return JWT |
| `POST /api/events` | Admin | Create event (enforces unique normalized code) |
| `GET /api/events` | Protected | List upcoming events (`startsAt >= now`) |
| `GET /api/events/search` | Protected | Search by `name`, `venue`, `category`, `from`/`to`, `minPrice`/`maxPrice` |
| `PUT /api/events/:id` | Admin | Update event (enforces unique code excluding self) |
| `DELETE /api/events/:id` | Admin | Delete event (blocked if confirmed bookings exist) |
| `POST /api/events/:id/add-seats` | Admin | Atomically add seats (`int >= 1`) |
| `POST /api/events/:id/book` | User | Book tickets atomically with price snapshot |
| `GET /api/bookings/me` | Protected | List caller's bookings (newest first) |
| `POST /api/bookings/:id/cancel` | Owner | Cancel before start time and restore seats |
### Standard Error Response Envelope
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "path": "tickets",
        "message": "tickets must be a whole number of at least 1"
      }
    ]
  }
}
```
---
## Available Scripts
### Backend (`backend/`)
| Script | Description |
| --- | --- |
| `npm run dev` | Start development server (`tsx watch src/server.ts`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production server (`node dist/server.js`) |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run Vitest suite once against PostgreSQL `postgres_test` |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:coverage` | Run backend tests with V8 coverage |
| `npm run lint` | Run ESLint across `src/` and `tests/` |
| `npm run format` / `format:check` | Format / check files with Prettier |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate:dev` | Create/apply interactive migration against `.env` |
| `npm run prisma:migrate:deploy` | Apply migrations against `.env` |
| `npm run prisma:migrate:test` | Apply migrations against `.env.test` |
| `npm run prisma:seed` | Seed admin, demo user, and sample events (idempotent) |
### Frontend (`frontend/`)
| Script | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server (`http://localhost:5173`) |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run preview` | Preview production bundle locally |
| `npm run typecheck` | Run `tsc -b --noEmit` |
| `npm test` | Run Vitest + React Testing Library component tests |
| `npm run lint` | Run ESLint across frontend source and tests |
---
## Test Report
### Scope & Testing Strategy
- **Strict Red → Green → Refactor commits:** Applied across all backend features and business rules (Auth registration/login/JWT/role guards, Events CRUD & `add-seats`, Search filters, Bookings, Concurrency oversell/double-cancel guards, and Cancellation).
- **Non-TDD plumbing:** Repo setup, Docker/Prisma configuration, Zod env validation, error-handler plumbing, database seed, and frontend UI styling.
- **Database Policy:** All backend API integration tests execute against a real PostgreSQL `16` test database (`postgres_test` on port `5433`, migrations applied via `tests/globalSetup.ts`, tables truncated between tests); pure domain rules are also unit-tested in isolation without a database (`tests/bookingsDomain.test.ts`). Frontend tests use Vitest + React Testing Library with `vi.spyOn(api, ...)` mocking HTTP calls.
### Backend Test & Coverage Results (`npm --prefix backend run test:coverage`)
- **Test Files:** `10 passed (10)`
- **Tests:** `84 passed (84)`
- **Coverage (V8):** `91.64%` Statements · `77.09%` Branches · `100%` Functions · `91.61%` Lines
| Suite | Tests | Scope |
| --- | --- | --- |
| `tests/auth.test.ts` | 8 | Register, bcrypt hashing, email normalization/uniqueness, login, JWT claims |
| `tests/authMiddleware.test.ts` | 7 | Bearer header parsing, expired/invalid JWTs, `ADMIN` vs `USER` role guard |
| `tests/events.test.ts` | 20 | Admin create/update/delete/`add-seats`, unique code check, upcoming list, delete guard |
| `tests/eventsSearch.test.ts` | 8 | Name/venue/category/date/price filters, combined filters, invalid range errors |
| `tests/bookings.test.ts` | 17 | Ticket rules, past events, price snapshots, concurrency oversell/cancel, ownership |
| `tests/bookingsDomain.test.ts` | 6 | Pure domain invariant unit tests without database |
| `tests/health.test.ts` | 4 | Health endpoint unit stubs + live PostgreSQL integration |
| `tests/errorHandling.test.ts` | 5 | `404`, malformed JSON `400`, `AppError`, `ZodError`, safe `500` envelope |
| `tests/config.test.ts` | 7 | Env validation (`PORT`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`) |
| `tests/testInfrastructure.test.ts` | 2 | DB reset, factories, `FakeClock` & `systemClock` |
### Frontend Component Test Results (`npm --prefix frontend test`)
- **Test Files:** `1 passed (1)` (`src/App.test.tsx`)
- **Tests:** `5 passed (5)`
- Covers: User login & dashboard rendering, disabled `Book` button on sold-out & started events + ticket booking flow, rupee-to-paise search filter conversion, conditional `Cancel Booking` visibility & cancellation in My Bookings, and Admin `Add Seats` modal workflow.
---
## Screenshots
### Login & Registration
![Login Screen](docs/screenshots/login.png)
### Upcoming Events Dashboard & Search Filters
![Events Dashboard](docs/screenshots/dashboard.png)
### My Bookings & Cancellation
![My Bookings Page](docs/screenshots/bookings.png)
### Admin Event Management Panel
![Admin Panel](docs/screenshots/admin.png)
### Admin Event Create
![Admin Panel](docs/screenshots/event.png)
### New Event Added
![Admin Panel](docs/screenshots/event-add.png)
---
## My AI Usage
### AI Tools Used
- **Google Gemini (Antigravity):** Used iteratively throughout development for step-by-step TDD planning, drafting test cases (`[RED]`), scaffolding TypeScript/Express/Prisma implementations (`[GREEN]`), reviewing SOLID boundaries (`[REFACTOR]`), Tailwind UI layout, and documentation.
- **Claude:** Used during initial spec breakdown, repository/phase audits, and domain design planning.
### How AI Was Used
- **Architecture & Domain Modeling:** Reviewed ambiguities in the specification (such as paise pricing, admin booking permissions, and delete constraints) and mapped them into `docs/design.md` before writing Prisma migrations.
- **TDD Workflow:** Drafted failing Vitest/Supertest integration tests first for each feature (`[RED]`), verified failure locally, implemented minimal Prisma/Express code (`[GREEN]`), and extracted shared helpers/domain functions (`[REFACTOR]`).
- **Debugging & Hardening:** Diagnosed environment issues (e.g., `.env.test` port targeting, Express 5 wildcard handling, TypeScript `erasableSyntaxOnly` and React 19 ESLint hook rules, and React Testing Library modal button disambiguation).
- **Frontend UI:** Generated clean React + Tailwind CSS components connected to the typed REST API client.
### Reflection on AI Impact
Using AI tools accelerated boilerplate setup (TypeScript/ESLint/Prettier/Vitest configuration, Zod schemas, and Tailwind modals) while letting me focus carefully on domain invariants, transactional concurrency guards (`seatsAvailable >= tickets` and conditional cancel updates), and keeping commit history aligned with Red → Green → Refactor. Checking every generated snippet with real PostgreSQL integration tests, type checks, and lint rules caught subtle edge cases early and ensured every piece of code was verified before committing.
_(All raw, unedited AI session transcripts are stored in [`prompts/`](prompts/).)_