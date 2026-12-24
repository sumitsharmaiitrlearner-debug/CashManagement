#!/usr/bin/env bash
set -euo pipefail

# Deploy target. Defaults = production.
# Dev workflow: APP=/srv/cashmanagement-dev SERVICE=cashmanagement-api-dev PORT=8003 BRANCH=dev ./deploy.sh
APP=${APP:-/srv/cashmanagement}
SERVICE=${SERVICE:-cashmanagement-api}
PORT=${PORT:-8002}
REPO=${REPO:-git@github.com:sumitsharmaiitrlearner-debug/CashManagement.git}
BRANCH=${BRANCH:-main}
KEEP=${KEEP:-5}

STAMP=$(date +%Y%m%d-%H%M%S)
REL="$APP/releases/$STAMP"
[ -e "$REL" ] && REL="$REL-$$"

echo "==> Cloning $BRANCH into $REL"
mkdir -p "$APP/releases"
git clone --depth 1 --branch "$BRANCH" "$REPO" "$REL"

cd "$REL/backend"
echo "==> Creating venv"
python3.12 -m venv venv
./venv/bin/pip install -q --upgrade pip
./venv/bin/pip install -q -r requirements.txt
./venv/bin/python -c "import fastapi, sqlalchemy, pymysql, pydantic; print('deps ok')"

echo "==> Wiring shared state"
ln -sfn "$APP/shared/.env" .env
rm -rf uploads
ln -s "$APP/shared/uploads" uploads

echo "==> Migrating"
./venv/bin/python migrate.py

echo "==> Switching release"
ln -sfn "$REL" "$APP/current"
sudo /usr/bin/systemctl restart "$SERVICE"

echo "==> Health check"
for _ in $(seq 1 25); do
  curl -fsS "http://127.0.0.1:$PORT/health" >/dev/null 2>&1 && break
  sleep 1
done
if ! curl -fsS "http://127.0.0.1:$PORT/health"; then
  echo "!! Health check failed" >&2
  journalctl -u "$SERVICE" -n 60 --no-pager >&2
  exit 1
fi
echo

echo "==> Pruning old releases (keep $KEEP)"
ls -1dt "$APP"/releases/*/ | tail -n +$((KEEP + 1)) | xargs -r rm -rf

echo "==> Deployed $STAMP"
