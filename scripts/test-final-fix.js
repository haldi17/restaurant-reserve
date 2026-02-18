// Test the final fix
const { startOfMonth, addDays } = require("date-fns-jalali")

console.log("=== Testing Final Fix ===\n")

const testYear = 2025
const testMonth = new Date(testYear, 1, 1, 0, 0, 0, 0) // February 2025

const normalizedMonth = new Date(
  testMonth.getFullYear(),
  testMonth.getMonth(),
  testMonth.getDate(),
  0, 0, 0, 0
)

const monthStart = startOfMonth(normalizedMonth)
const normalizedMonthStart = new Date(
  monthStart.getFullYear(),
  monthStart.getMonth(),
  monthStart.getDate(),
  0, 0, 0, 0
)

console.log("Month start:", normalizedMonthStart.toISOString())
console.log("Month start local:", normalizedMonthStart.toString())

// Test day 15 with the fix
const day15_raw = addDays(normalizedMonthStart, 14)
console.log("\nDay 15 (raw from addDays):")
console.log("  ISO:", day15_raw.toISOString())
console.log("  Local:", day15_raw.toString())
console.log("  getFullYear():", day15_raw.getFullYear())
console.log("  getMonth():", day15_raw.getMonth())
console.log("  getDate():", day15_raw.getDate())

// Apply the fix: extract components and create new Date
const year = day15_raw.getFullYear()
const month = day15_raw.getMonth()
const dayOfMonth = day15_raw.getDate()
const day15_fixed = new Date(year, month, dayOfMonth, 0, 0, 0, 0)

console.log("\nDay 15 (after fix):")
console.log("  ISO:", day15_fixed.toISOString())
console.log("  Local:", day15_fixed.toString())

// Extract date key
const d15_year = day15_fixed.getFullYear()
const d15_month = String(day15_fixed.getMonth() + 1).padStart(2, "0")
const d15_day = String(day15_fixed.getDate()).padStart(2, "0")
const d15_key = `${d15_year}-${d15_month}-${d15_day}`

console.log("  Date key:", d15_key)
console.log("  Expected: 2025-02-04 (15 Bahman 1403)")
console.log("  Match:", d15_key === "2025-02-04" ? "✓ CORRECT" : "✗ WRONG")

// Also test what the actual 15 Bahman date should be
// According to the previous test, Feb 4 = Jalali day 16
// So maybe 15 Bahman is actually Feb 3?
console.log("\nChecking: Maybe 15 Bahman is Feb 3?")
const day14_raw = addDays(normalizedMonthStart, 13)
const day14_fixed = new Date(
  day14_raw.getFullYear(),
  day14_raw.getMonth(),
  day14_raw.getDate(),
  0, 0, 0, 0
)
const d14_key = `${day14_fixed.getFullYear()}-${String(day14_fixed.getMonth() + 1).padStart(2, "0")}-${String(day14_fixed.getDate()).padStart(2, "0")}`
console.log("  Day 14 date key:", d14_key)
