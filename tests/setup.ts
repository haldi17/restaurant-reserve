import { config } from "dotenv"
import path from "path"

config({ path: path.resolve(process.cwd(), ".env.test") })

process.env.JWT_SECRET ??= "test-jwt-secret-for-cavo-next"
process.env.DATABASE_URL ??=
  "postgresql://cavo:cavo@localhost:5433/cavo_test"
process.env.SMS_API_URL ??= "http://127.0.0.1:9/sms"
process.env.SMS_API_KEY ??= "test-sms-key"
process.env.SMS_CLIENT_ID ??= "cavo"

const dbUrl = process.env.DATABASE_URL
if (!dbUrl.includes("5433") || !dbUrl.includes("cavo_test")) {
  throw new Error(
    `Refusing to run tests against non-test DATABASE_URL: ${dbUrl}`
  )
}
