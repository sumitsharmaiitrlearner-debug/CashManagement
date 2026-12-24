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
