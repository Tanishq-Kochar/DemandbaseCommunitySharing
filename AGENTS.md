# Project: CampusShare — Community Resource Sharing App
- Stack: React (Vite + Tailwind CSS) in `/frontend`, Node.js (Express + SQLite) in `/backend`.
- Auth: Simple JWT or session-based auth (register/login with name, email, block/dorm, password) PLUS a "Quick Demo Login" selector on the login page for pre-seeded users.
- Persistence: SQLite database file (`/backend/data/campusshare.db`) with automatic schema creation and idempotent seed data (3 users, 10 realistic items, 2 sample borrow requests).

## Directory Ownership (Do Not Collide)
- Backend lane: `/backend` (Express server on port 5000, SQLite DB, REST API, seed script)
- Frontend lane: `/frontend` (Vite React app on port 5173, Tailwind UI, API client)

## API Contract
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/items` (supports `?search=&category=&availableOnly=true`), `POST /api/items`, `PATCH /api/items/:id`, `DELETE /api/items/:id`
- `POST /api/requests` (borrower requests an item with `start_date`, `end_date`, `note`)
- `GET /api/requests/incoming` (requests for items I own)
- `GET /api/requests/outgoing` (requests I made)
- `PATCH /api/requests/:id/status` (owner can `approve`, `reject`, or `mark_returned`; borrower can `cancel`)
- `GET /api/users/:id/stats` (items shared, returns completed, trust score)

## Edge Cases Required
- Cannot request your own item.
- Cannot request an item that is currently `borrowed`.
- Approving a request sets item status to `borrowed` and auto-rejects other `pending` requests for that item.
- Marking returned sets item status back to `available` and increments borrower's on-time return count.
- Validate `end_date >= start_date`.