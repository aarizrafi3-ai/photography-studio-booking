# Photography Studio Booking

Packages, clients and shoots. A full-stack web app built by **Aariz Rafi**.

## Features
- Sign up / log in with hashed passwords (scrypt) and token sessions
- 3 linked data modules with create, read, update, delete and search
- Server-side validation (required fields, numbers, dates, emails, dropdown values, links between records)
- Dashboard with counts, totals and charts
- SQLite database with foreign keys, created automatically with demo data
- Responsive UI

## Tech stack
- **Backend:** Node.js (built-in `http`, `node:sqlite`, `crypto`) — no npm packages
- **Database:** SQLite
- **Frontend:** HTML, CSS, vanilla JavaScript

## Run it
Needs Node.js 22.5 or newer.

```bash
npm start
```

Open http://localhost:3000 and log in with the demo account `demo@example.com` / `demo1234`, or create your own.

## Data model
- **Photo Packages**: `name` (required), `price` (required), `hours`
- **Clients**: `name` (required), `phone` (required), `email`
- **Shoots**: `package` (required) → PhotoPackage, `client` (required) → Client, `date` (required), `location`, `status` [Booked/Shot/Delivered]

## API
All routes except auth need the header `Authorization: Bearer <token>`.

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in, returns token |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/stats` | Dashboard numbers |
| GET | `/api/photo_packages?q=` | List / search photo packages |
| GET | `/api/photo_packages/:id` | Get one |
| POST | `/api/photo_packages` | Create |
| PUT | `/api/photo_packages/:id` | Update |
| DELETE | `/api/photo_packages/:id` | Delete |
| GET | `/api/clients?q=` | List / search clients |
| GET | `/api/clients/:id` | Get one |
| POST | `/api/clients` | Create |
| PUT | `/api/clients/:id` | Update |
| DELETE | `/api/clients/:id` | Delete |
| GET | `/api/shoots?q=` | List / search shoots |
| GET | `/api/shoots/:id` | Get one |
| POST | `/api/shoots` | Create |
| PUT | `/api/shoots/:id` | Update |
| DELETE | `/api/shoots/:id` | Delete |

## Author
**Aariz Rafi** — © 2026 Aariz Rafi. All rights reserved. See `LICENSE`.
