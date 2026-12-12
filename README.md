# Event Ticket Booking System (TDD Kata)

Full-stack Event Ticket Booking System built with Test-Driven Development (Red → Green → Refactor).

## Prerequisites

- **Node.js `22.24.0`** (managed per-project via [`mise`](https://mise.jdx.dev/) using `mise.toml`)
- **Docker & Docker Compose** (for PostgreSQL development and test databases)

## Setup & Running Locally

1. **Install Node.js for this project (if using `mise`):**
   ```bash
   mise install
   ```

2. **Start the PostgreSQL databases (dev on `5432`, test on `5433`):**
   ```bash
   docker compose up -d
   ```

3. **Configure backend environment files:**
   ```bash
   cp backend/.env.example backend/.env
   ```
   Create `backend/.env.test` for automated tests:
   ```env
   PORT=3001
   DATABASE_URL="postgresql://postgres:postgres@localhost:5433/event_booking_test?schema=public"
   ```

4. **Install dependencies and initialize Prisma:**
   ```bash
   cd backend
   npm install
   npm run prisma:generate
   npm run prisma:migrate:deploy
   npm run prisma:migrate:test
   ```

5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Health endpoint: `GET http://localhost:3000/api/health`

## Running Tests & Quality Checks

From `backend/`:

```bash
npm test
npm run test:coverage
npm run lint
npm run format:check
npm run typecheck
npm run build
```

## Backend Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start development server with `tsx watch` |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled server (`dist/server.js`) |
| `npm run typecheck` | Run TypeScript type checks without emitting files |
| `npm test` | Run Vitest test suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:coverage` | Run tests with V8 coverage report |
| `npm run lint` | Run ESLint across `src/` and `tests/` |
| `npm run format` | Format backend files with Prettier |
| `npm run format:check` | Verify Prettier formatting |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate:dev` | Run interactive Prisma migration against `.env` |
| `npm run prisma:migrate:deploy` | Apply pending migrations against `.env` |
| `npm run prisma:migrate:test` | Apply pending migrations against `.env.test` |

## API Error Response Format

All API error responses use a consistent JSON envelope (`details` is included when field-level validation issues exist):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error message",
    "details": [
      {
        "path": "tickets",
        "message": "Number must be greater than or equal to 1"
      }
    ]
  }
}
```
