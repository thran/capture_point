#!/usr/bin/env bash
set -euo pipefail

HOST="pugna.cz"

# Load SSH key into agent if not already loaded
if ! ssh-add -l &>/dev/null; then
  ssh-add ~/.ssh/id_ed25519
fi
REMOTE_DIR="/var/www/webs/capture_point/source"

echo "==> Syncing files to ${HOST}:${REMOTE_DIR}"
rsync -az --delete \
  --exclude='.next/' \
  --exclude='node_modules/' \
  --exclude='.env' \
  --exclude='*.db' \
  --exclude='shadow.db' \
  . "${HOST}:${REMOTE_DIR}"

echo "==> Running deployment on server"
ssh "${HOST}" bash <<'REMOTE'
  set -euo pipefail
  cd /var/www/webs/capture_point/source

  echo "--- npm install"
  npm install

  echo "--- prisma migrate deploy"
  npx prisma migrate deploy

  echo "--- build"
  npm run build

  echo "--- restart"
  pm2 restart capture-point

  echo "--- done"
REMOTE

echo "==> Deploy complete"
