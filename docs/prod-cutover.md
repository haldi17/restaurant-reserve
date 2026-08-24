# Prod cutover: cavo-reserve → cavo-next

Safe replace of `https://reserve.cavolounge.ir` on `tech-srv2` (`172.18.1.201`) without deleting the Postgres volume.

**Do not put passwords or API keys in this file.**

## Live topology (baseline)

| Item | Value |
|------|--------|
| App dir (old) | `/home/tech/cavo-reserve` |
| Compose project | `cavo-reserve` (keeps volume names) |
| Containers | `cavo-app`, `cavo-postgres` |
| Volumes | `cavo-reserve_cavo_postgres_data`, `cavo-reserve_cavo_uploads` |
| Upstream | Nexus nginx → `cavo-app:3000` on `dgtech-nexus_default` |
| SMS | `http://host.docker.internal:4000/sms` |

Compose in this repo sets `name: cavo-reserve` so deploying from `/home/tech/cavo-next` still remounts the **same** volumes.

## Phase 0 — Preflight

```bash
# Local
pnpm build
TZ=UTC pnpm test

# Server
df -h /
docker builder prune -f   # if disk is tight
docker inspect cavo-app --format '{{.Image}}'
docker tag cavo-reserve:latest cavo-reserve:pre-next
```

## Phase 1 — Backups (mandatory)

```bash
STAMP=$(date +%Y%m%d-%H%M)
BK=/home/tech/db-backups/cavo-pre-next-$STAMP
mkdir -p "$BK"

cd /home/tech/cavo-reserve

docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U cavo -d cavo_reservation --format=custom -f /tmp/cavo.dump
docker cp cavo-postgres:/tmp/cavo.dump "$BK/cavo-pre-next.dump"

docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U cavo -d cavo_reservation | gzip > "$BK/cavo-pre-next.sql.gz"

cp .env docker-compose.prod.yml "$BK/"
cp /path/to/nexus/nginx/extra/reserve.cavolounge.ir.conf "$BK/" 2>/dev/null || true

docker run --rm \
  -v cavo-reserve_cavo_uploads:/data \
  -v "$BK":/backup \
  alpine tar czf /backup/uploads.tgz -C /data .
```

### Restore drill (before any schema change)

```bash
docker run --rm -d --name cavo-restore-drill \
  -e POSTGRES_PASSWORD=drill \
  -e POSTGRES_USER=cavo \
  -e POSTGRES_DB=cavo_reservation \
  postgres:16-alpine

docker cp "$BK/cavo-pre-next.dump" cavo-restore-drill:/tmp/cavo.dump
# wait for ready
docker exec cavo-restore-drill pg_isready -U cavo
docker exec cavo-restore-drill \
  pg_restore -U cavo -d cavo_reservation --no-owner /tmp/cavo.dump
docker exec cavo-restore-drill \
  psql -U cavo -d cavo_reservation -c 'SELECT COUNT(*) FROM "User";'
# expect 5 (or current live count)
docker rm -f cavo-restore-drill
```

## Phase 2 — Deploy tree on server

```bash
# From your workstation (example: rsync / scp / git clone)
# Destination: /home/tech/cavo-next

cd /home/tech
mv cavo-reserve "cavo-reserve.bak-$STAMP"
# leave bak tree intact for rollback

# Ensure /home/tech/cavo-next has Dockerfile, compose, scripts/prod-schema-bridge.sql
cp "cavo-reserve.bak-$STAMP/.env" /home/tech/cavo-next/.env
# Edit .env: keep POSTGRES_*, JWT_*, SMS_*; add Band Saman vars from .env.production.example
```

## Phase 3 — Build + cutover

```bash
cd /home/tech/cavo-next

# Build while old stack still serves traffic
docker compose -f docker-compose.prod.yml build

# Short downtime starts here
docker compose -f docker-compose.prod.yml down
# Named volumes are NOT removed

docker compose -f docker-compose.prod.yml up -d
# Entrypoint runs: prod-schema-bridge.sql → prisma db push → unique index → server
docker compose -f docker-compose.prod.yml logs -f app
```

Bridge SQL (idempotent) drops unused Payment card-to-card columns, drops enum `"PaymentMethod"` only if it is still an enum, remaps `customer_club` / `pending_review`, expands `UserRole`, then Prisma creates the new `PaymentMethod` **table** and additive models.

**Never** pass `--accept-data-loss` on first prod push. If push refuses, restore from dump, fix bridge, retry on a restore-drill first.

## Phase 4 — Smoke checklist

Against `https://reserve.cavolounge.ir`:

- [ ] TLS / site loads
- [ ] Existing admin/staff login
- [ ] Locations, sections, tables present
- [ ] Create a test reservation
- [ ] OTP SMS via host microservice
- [ ] Admin POS / menu / kitchen pages load

Row sanity:

```bash
docker exec cavo-postgres psql -U cavo -d cavo_reservation -c \
  'SELECT COUNT(*) AS users FROM "User"; SELECT COUNT(*) AS locations FROM "Location";'
```

## Phase 5 — Rollback

```bash
cd /home/tech/cavo-next
docker compose -f docker-compose.prod.yml down

cd /home/tech
rm -rf cavo-next-failed   # optional rename
mv cavo-next "cavo-next.failed-$STAMP"
mv "cavo-reserve.bak-$STAMP" cavo-reserve

cd /home/tech/cavo-reserve
docker tag cavo-reserve:pre-next cavo-reserve:latest
docker compose -f docker-compose.prod.yml up -d

# If DB was mutated and old app misbehaves:
docker exec -i cavo-postgres psql -U cavo -d postgres -c \
  'DROP DATABASE IF EXISTS cavo_reservation WITH (FORCE); CREATE DATABASE cavo_reservation OWNER cavo;'
docker cp "$BK/cavo-pre-next.dump" cavo-postgres:/tmp/cavo.dump
docker exec cavo-postgres \
  pg_restore -U cavo -d cavo_reservation --no-owner /tmp/cavo.dump
```

Keep `cavo-reserve:pre-next` and bak tree ≥ 7 days.

## Phase 6 — Hygiene

- Seed payment gateways / methods if needed (`pnpm db:seed` inside a one-off container or admin UI)
- Confirm cron dumps under `/home/tech/db-backups/cavo/`
- Rotate SSH password used during cutover; prefer key auth for `tech`
- Do not delete bak until smoke is stable for a week

## In-repo artifacts

| File | Role |
|------|------|
| `Dockerfile` | Multi-stage Next + Prisma + tsx server |
| `docker-compose.prod.yml` | `name: cavo-reserve`, `cavo-app`, nexus network |
| `docker-entrypoint.sh` | Bridge → `db push` → unique index → start |
| `scripts/prod-schema-bridge.sql` | Enum/table name clash + role/status remap |
| `.env.production.example` | Env template (no secrets) |
