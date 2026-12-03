# CampusShare

## Problem Solved

Students often need a calculator, textbook, lab tool, or piece of sports gear for a short time. CampusShare helps them find items listed by hostel neighbors and keeps track of who requested, borrowed, and returned each item.

## Key Features

- Register with a name, email, hostel block or room, and password, or choose a seeded profile with **Quick Demo Login**.
- Search listings by item details, owner name, or hostel location, and filter by category or availability.
- Publish and remove your own listings. The API also supports editing listings.
- Request an item with start and end dates and an optional note. The dashboard shows incoming and outgoing requests, owner approvals and rejections, borrower cancellations, and completed returns.
- View items shared, completed returns, trust score, and pending incoming requests in **My Dashboard**.

## Tech Stack

| Layer | Tools |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, Lucide icons |
| Backend | Node.js, Express, JSON REST API |
| Persistence | SQLite via `better-sqlite3` |
| Authentication | JWT bearer tokens and `bcryptjs` password hashing |

## Architecture and Edge Cases Handled

React calls Express through [`frontend/src/api.js`](frontend/src/api.js). Express routes delegate to controllers, which enforce ownership and request rules and read or write SQLite. [`backend/db/database.js`](backend/db/database.js) creates `backend/data/campusshare.db` and enables write-ahead logging and foreign keys. On startup, [`backend/db/seed.js`](backend/db/seed.js) initializes the schema and seeds an empty database with 3 users, 10 items, and 2 pending requests.

- **Request validation.** The API rejects requests for your own item, an already borrowed item, or an item for which you already have a pending request. Both dates must be parseable, and the end date can be the same as or later than the start date.
- **Approval.** [`requestController.js`](backend/controllers/requestController.js) checks that the actor owns the item, the request is pending, and the item is available. One transaction approves the chosen request, marks the item borrowed, and rejects every other pending request for that item. An exception rolls back the writes together.
- **Return.** The owner can mark an approved request returned. One transaction changes the request to returned, makes the item available, and increments the borrower's `completed_returns` once. The counter includes all completed returns regardless of the due date.
- **Other ownership rules.** Only the owner can reject a pending request, and only the borrower can cancel their own pending request. The API blocks deletion of a borrowed item.

Approval reserves the item immediately and keeps it borrowed until the owner records the return. The requested dates describe the proposed loan period.

## Demo Credentials

Select a profile under **Quick Demo Login**, or sign in with the credentials below.

| Profile | Email | Password | Hostel |
| --- | --- | --- | --- |
| Aarav | `aarav@campus.edu` | `password123` | Block A, room 204 |
| Priya | `priya@campus.edu` | `password123` | Block B, room 112 |
| Kabir | `kabir@campus.edu` | `password123` | Block C, room 308 |

On a fresh database, sign in as Priya and open **My Dashboard → Incoming Requests**. Approve Aarav's request for her Wacom One Drawing Tablet, then select **Mark Returned** to make the listing available again.

## Local Setup

Use Node.js 24.x with npm. Open two terminals at the project root and keep both running. These commands use Windows PowerShell. On macOS or Linux, use `npm` in place of `npm.cmd`.

**Terminal 1 · Backend**

```powershell
cd backend
npm.cmd ci
npm.cmd run dev
```

The backend starts on port `5000` and creates and seeds the SQLite database on the first run. Check [the health endpoint](http://localhost:5000/api/health) to confirm that the API is running.

**Terminal 2 · Frontend**

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev -- --strictPort
```

Open [CampusShare](http://localhost:5173). The frontend defaults to `http://localhost:5000/api`. Keep port `5173` free because the API allows the frontend origin on that port.
