// Script to find and add missing holidays, especially 15 Bahman
const { format, startOfMonth, addDays } = require("date-fns-jalali")

console.log("=== Finding Missing Holidays ===\n")

// 15 Bahman dates for different years
const bahman15Dates = {
  1403: "2025-02-04", // Need to verify
  1404: "2026-02-04",
  1405: "2027-02-04",
}

// Test: What does addDays(monthStart, 14) actually give us?
Object.keys(bahman15Dates).forEach(jalaliYear => {
  const expected = bahman15Dates[jalaliYear]
  const [year, month, day] = expected.split("-").map(Number)
  
  // Find the month that contains this date
  const testDate = new Date(year, month - 1, day, 0, 0, 0, 0)
  const monthStart = startOfMonth(testDate)
  
  const day15 = addDays(monthStart, 14)
  const d15_key = `${day15.getFullYear()}-${String(day15.getMonth() + 1).padStart(2, "0")}-${String(day15.getDate()).padStart(2, "0")}`
  
  console.log(`Year ${jalaliYear}:`)
  console.log(`  Expected: ${expected}`)
  console.log(`  Got from addDays(monthStart, 14): ${d15_key}`)
  console.log(`  Jalali date: ${format(day15, "yyyy/MM/dd")}`)
  
  // Try adding 15 days instead
  const day15_alt = addDays(monthStart, 15)
  const d15a_key = `${day15_alt.getFullYear()}-${String(day15_alt.getMonth() + 1).padStart(2, "0")}-${String(day15_alt.getDate()).padStart(2, "0")}`
  console.log(`  Got from addDays(monthStart, 15): ${d15a_key}`)
  console.log(`  Jalali date: ${format(day15_alt, "yyyy/MM/dd")}`)
  console.log(`  Which matches expected? ${d15a_key === expected ? "YES - use +15" : d15_key === expected ? "YES - use +14" : "NEITHER"}`)
  console.log()
})
