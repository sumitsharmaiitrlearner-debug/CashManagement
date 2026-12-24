# Cash Management

Standalone cash-tracking project. Fully isolated from the HotelManagement
codebase so it can be moved to its own hosting instance at any time — it shares
only the server machine, nothing else.

## Isolation guarantees

| Concern | This project | HotelManagement |
|---|---|---|
| Git repo | `CashManagement` | `HotelMangementSystem` |
| Local folder | `Development/CashManagement` | `Development/HotelManagement` |
| Database | `cashmanagement_db` | `hotel_db` |
| Server root | `/srv/cashmanagement{,-dev}` | `/srv/sahaj{,-dev}` |
| Services | `cashmanagement-api{,-dev}` | `sahaj-api{,-dev}` |
| API ports | `8002` (prod), `8003` (dev) | `8000` (prod), `8001` (dev) |
| Site | `cash.ramdham.tech` / `cash-dev.ramdham.tech` | `app./dev.ramdham.tech` |
| Backend env | `/srv/cashmanagement/shared/.env` | `/srv/sahaj/shared/.env` |

No imports, shared modules, or shared state exist between the two projects.

## Layout

```
backend/    FastAPI app (main.py), SQLAlchemy models, tests
frontend/   React + Vite + TypeScript + Tailwind v4
deploy/     deploy.sh, backup.sh, systemd units, Caddy snippet
```

## Features — Cash Collection

Cash Collectors, Managers and Admins record cash with a photo, a category and
an auto-picked location; approvals follow a strict hierarchy; an admin watches
totals and every transaction.

- **Left-side navigation**: sidebar menu (desktop) / slide-in drawer (mobile).
- **New Collection**: amount, category, **required cash photo** (compressed in
  the browser), optional note, **auto-picked GPS location** with a Google Maps
  link.
- **Approval hierarchy**:

| Created by | Approval rule |
|---|---|
| **Admin** | **Auto-approved** at creation |
| **Manager** | **Admin only** approves / rejects |
| **Cash Collector (STAFF)** | **Manager or Admin** approves / rejects |

  Nobody can approve or reject their own submission.
- **Approvals** (manager/admin): Pending / Approved / Rejected / All tabs,
  full-size photo viewer, **Approve** or **Reject with a reason**. Manager
  submissions show "only an Admin can approve" for non-admin reviewers.
- **Staff Management** (manager/admin): create, edit, deactivate/reactivate and
  reset passwords.
  - Managers can create **Cash Collector** accounts only (and manage only Cash
    Collector accounts).
  - Admins can create and manage both **Manager** and **Cash Collector**
    accounts; Admins cannot be modified through this screen.
- **Dashboard** (admin): approved / pending / rejected totals, today's and
  this month's approved money, recent activity.
- **Transactions** (admin): filter by status, collected by, category and date
  range. Every card shows **who collected** it, **when** it was collected, the
  **location coordinates**, the clickable **Google Maps URL** and a small
  embedded **map preview**.
- **Categories** (admin): add, rename, deactivate tags.
- **Roles:** `STAFF` = Cash Collector (collects) · `MANAGER` (approves
  collector entries, creates collectors) · `ADMIN` (auto-approved entries, staff
  management, approvals, totals).

### Default logins (created by `seed.py` — change them)

| Login ID | Password | Role |
|---|---|---|
| `admin` | `Admin@2026!` | ADMIN |
| `manager` | `Manager@2026!` | MANAGER |
| `staff` | `Staff@2026!` | STAFF |

```bash
cd backend && ./venv/bin/python seed.py   # idempotent
```

### Main API endpoints

```
POST /api/auth/login            GET  /api/auth/me
GET  /api/categories            POST /api/categories (admin)
PUT  /api/categories/{id}       (admin)
POST /api/collections           (multipart: amount, category_id, photo*)
GET  /api/collections/mine      GET  /api/collections (manager/admin, filters)
GET  /api/collections/{id}      GET  /api/collections/{id}/photo
POST /api/collections/{id}/approve|reject   (manager/admin)
GET  /api/users                 GET  /api/users (manager: collectors only)
POST /api/users                 PUT  /api/users/{id}   (manager/admin)
PUT  /api/users/{id}/password   (manager: collectors only)
GET  /api/staff                 (manager/admin — active people, for filters)
GET  /api/stats                 (admin)
GET  /health                    GET  /health/db
```

Photos are stored under `uploads/collections/YYYY/MM/` (a symlink to
`$APP/shared/uploads` on the server) and served only through the authenticated
photo endpoint — never as public static files.


## Local development

Backend (port 8002):

```bash
cd backend
python3.12 -m venv venv
./venv/bin/pip install -r requirements.txt
cp .env.example .env   # fill in MYSQL_* values
./venv/bin/python migrate.py
./venv/bin/uvicorn main:app --port 8002 --reload
```

Frontend (port 5174, proxies `/api` and `/health` to :8002):

```bash
cd frontend
npm install
npm run dev
```

Tests:

```bash
cd backend && ./venv/bin/python -m unittest discover -s tests -v
cd frontend && npm run build && npm run lint
```

## Deployment

Everything is release-directory based (`releases/<stamp>` + `current` symlink),
identical in shape to the other project but with its own roots.

Production (`cash.ramdham.tech`, port 8002):

```bash
APP=/srv/cashmanagement SERVICE=cashmanagement-api PORT=8002 BRANCH=main ./deploy/deploy.sh
```

Dev (`cash-dev.ramdham.tech`, port 8003):

```bash
APP=/srv/cashmanagement-dev SERVICE=cashmanagement-api-dev PORT=8003 BRANCH=dev ./deploy/deploy.sh
```

One-time server setup (see `deploy/` for the unit files and Caddy snippet):

1. Create MySQL database + user: `cashmanagement_db` / `cashapp`.
2. Install systemd units from `deploy/*.service`.
3. Add the site blocks from `deploy/Caddyfile.snippet` to the server Caddyfile.
4. Put env values at `$APP/shared/.env` (from `backend/.env.example`).
5. Configure `mysqldump --login-path=cash_backup` and schedule `deploy/backup.sh`.

## Moving to a separate host

The project has no dependency on this machine: export `cashmanagement_db`
with `mysqldump`, copy the repo, and run the same `deploy/deploy.sh` against
the new host. Nothing else needs to change.
