import { config } from "dotenv"
import { execSync } from "child_process"
import path from "path"

config({ path: path.resolve(process.cwd(), ".env.test") })

const url = process.env.DATABASE_URL
if (!url || !url.includes("5433") || !url.includes("cavo_test")) {
  console.error(
    "Refusing to push schema: DATABASE_URL must point at test DB on :5433/cavo_test"
  )
  process.exit(1)
}

try {
  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    stdio: "inherit",
    env: process.env,
  })
  execSync("npx tsx scripts/ensure-test-unique-index.ts", {
    stdio: "inherit",
    env: process.env,
  })
} catch {
  console.error(
    "test schema prepare failed. Is Docker Postgres up? Run: pnpm test:db:up"
  )
  process.exit(1)
}
