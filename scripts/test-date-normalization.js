// Test to understand the exact issue with date normalization
const { startOfMonth, addDays } = require("date-fns-jalali")

console.log("=== Testing Date Normalization Issue ===\n")

const testMonth = new Date(2025, 1, 1, 0, 0, 0, 0) // February 1, 2025
const normalizedMonth = new Date(
  testMonth.getFullYear(),
  testMonth.getMonth(),
  testMonth.getDate(),
  0, 0, 0, 0
)

const monthStart = startOfMonth(normalizedMonth)
console.log("Month start:", monthStart.toISOString())
console.log("Month start local:", monthStart.toString())

const normalizedMonthStart = new Date(
  monthStart.getFullYear(),
  monthStart.getMonth(),
  monthStart.getDate(),
  0, 0, 0, 0
)
console.log("\nNormalized month start:", normalizedMonthStart.toISOString())
console.log("Normalized month start local:", normalizedMonthStart.toString())

// Test addDays
console.log("\n--- Testing addDays ---")
for (let i = 13; i <= 15; i++) {
  const date = addDays(normalizedMonthStart, i - 1)
  console.log(`\nDay ${i} (addDays + ${i - 1}):`)
  console.log("  ISO:", date.toISOString())
  console.log("  Local:", date.toString())
  console.log("  getFullYear():", date.getFullYear())
  console.log("  getMonth():", date.getMonth())
  console.log("  getDate():", date.getDate())
  
  // Extract date key
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const dateKey = `${year}-${month}-${day}`
  console.log("  Date key:", dateKey)
  
  // Normalize and extract again
  const normalized = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0, 0, 0, 0
  )
  const n_year = normalized.getFullYear()
  const n_month = String(normalized.getMonth() + 1).padStart(2, "0")
  const n_day = String(normalized.getDate()).padStart(2, "0")
  const n_dateKey = `${n_year}-${n_month}-${n_day}`
  console.log("  Normalized date key:", n_dateKey)
  console.log("  Same?", dateKey === n_dateKey ? "Yes" : "NO - DIFFERENT!")
}
