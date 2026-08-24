#!/bin/sh
set -e
# Use local binaries — avoid `pnpm exec` lockfile verification on every start
PRISMA="./node_modules/.bin/prisma"
TSX="./node_modules/.bin/tsx"

# Idempotent bridge: PaymentMethod enum → table name free, roles/status aligned
if [ -f scripts/prod-schema-bridge.sql ]; then
  echo "[entrypoint] running prod schema bridge"
  "$PRISMA" db execute --schema prisma/schema.prisma --file scripts/prod-schema-bridge.sql
fi

echo "[entrypoint] prisma db push"
"$PRISMA" db push --skip-generate

# Best-effort partial unique index (safe if already present)
"$PRISMA" db execute --schema prisma/schema.prisma \
  --file prisma/migrations/20260823120000_reservation_active_table_slot_uniq/migration.sql \
  || true

exec env NODE_ENV=production "$TSX" server.ts
