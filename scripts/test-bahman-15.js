// Comprehensive test for 15 Bahman date conversion issue
const { format, startOfMonth, addDays, getYear, getMonth, getDate } = require("date-fns-jalali")

console.log("=== Testing 15 Bahman Date Conversion ===\n")

// Test years: 2024, 2025, 2026, 2027
const testYears = [2024, 2025, 2026, 2027]

testYears.forEach(year => {
  console.log(`\n--- Testing Year ${year} ---`)
  
  // Find Bahman month start for this year
  // Bahman is month 11 in Jalali calendar
  // We need to find when Bahman starts in Gregorian calendar
  
  // Start from January 1st of the year and find Bahman
  let testDate = new Date(year, 0, 1, 0, 0, 0, 0) // Jan 1
  
  // Iterate through months to find Bahman (month 11)
  let bahmanStart = null
  for (let i = 0; i < 365; i++) {
    const jalaliMonth = getMonth(testDate) + 1 // getMonth returns 0-11, we need 1-12
    if (jalaliMonth === 11) { // Bahman
      bahmanStart = startOfMonth(testDate)
      break
    }
    testDate = new Date(testDate.getTime() + 24 * 60 * 60 * 1000) // Add one day
  }
  
  if (!bahmanStart) {
    console.log(`  Could not find Bahman start for ${year}`)
    return
  }
  
  console.log(`  Bahman start (Gregorian): ${bahmanStart.toISOString().split('T')[0]}`)
  console.log(`  Bahman start (Jalali): ${format(bahmanStart, "yyyy/MM/dd")}`)
  
  // Get day 15 of Bahman
  const bahman15 = addDays(bahmanStart, 14) // Day 1 + 14 = Day 15
  
  // Extract date key using our method
  const year_g = bahman15.getFullYear()
  const month_g = String(bahman15.getMonth() + 1).padStart(2, "0")
  const day_g = String(bahman15.getDate()).padStart(2, "0")
  const dateKey = `${year_g}-${month_g}-${day_g}`
  
  console.log(`  15 Bahman (Gregorian): ${bahman15.toISOString().split('T')[0]}`)
  console.log(`  15 Bahman (Jalali): ${format(bahman15, "yyyy/MM/dd")}`)
  console.log(`  Extracted date key: ${dateKey}`)
  
  // Also check day 14
  const bahman14 = addDays(bahmanStart, 13)
  const year14_g = bahman14.getFullYear()
  const month14_g = String(bahman14.getMonth() + 1).padStart(2, "0")
  const day14_g = String(bahman14.getDate()).padStart(2, "0")
  const dateKey14 = `${year14_g}-${month14_g}-${day14_g}`
  console.log(`  14 Bahman date key: ${dateKey14}`)
  
  // Check what the actual Gregorian date should be for 15 Bahman
  // Using online converter: 15 Bahman 1403 = February 4, 2025
  // 15 Bahman 1404 = February 4, 2026
  const expectedDates = {
    2024: "2024-02-04", // Approximate
    2025: "2024-02-04", // 15 Bahman 1403
    2026: "2025-02-04", // 15 Bahman 1404
    2027: "2026-02-04", // 15 Bahman 1405
  }
  
  const expected = expectedDates[year]
  if (expected) {
    console.log(`  Expected date key: ${expected}`)
    console.log(`  Match: ${dateKey === expected ? "✓ CORRECT" : "✗ WRONG"}`)
    if (dateKey !== expected) {
      console.log(`  ERROR: Date is off by one day!`)
    }
  }
})

// Test the actual calendar generation process
console.log("\n\n=== Testing Calendar Generation Process ===")

const testYear = 2025
const testMonth = new Date(testYear, 1, 1, 0, 0, 0, 0) // February 2025

// Normalize to midnight
const normalizedMonth = new Date(
  testMonth.getFullYear(),
  testMonth.getMonth(),
  testMonth.getDate(),
  0, 0, 0, 0
)

console.log(`\nTest month: ${normalizedMonth.toISOString().split('T')[0]}`)
console.log(`Jalali: ${format(normalizedMonth, "yyyy/MM/dd")}`)

// Get month start using date-fns-jalali
const monthStart = startOfMonth(normalizedMonth)
console.log(`Month start (from startOfMonth): ${monthStart.toISOString().split('T')[0]}`)
console.log(`Month start Jalali: ${format(monthStart, "yyyy/MM/dd")}`)

// Normalize month start
const normalizedMonthStart = new Date(
  monthStart.getFullYear(),
  monthStart.getMonth(),
  monthStart.getDate(),
  0, 0, 0, 0
)
console.log(`Normalized month start: ${normalizedMonthStart.toISOString().split('T')[0]}`)

// Test day 15 extraction
const day15 = addDays(normalizedMonthStart, 14)
console.log(`\nDay 15 (addDays + 14): ${day15.toISOString().split('T')[0]}`)
console.log(`Day 15 Jalali: ${format(day15, "yyyy/MM/dd")}`)

// Extract date key
const d15_year = day15.getFullYear()
const d15_month = String(day15.getMonth() + 1).padStart(2, "0")
const d15_day = String(day15.getDate()).padStart(2, "0")
const d15_key = `${d15_year}-${d15_month}-${d15_day}`
console.log(`Day 15 date key: ${d15_key}`)

// Check if this matches what we expect
console.log(`\nExpected: 2025-02-04 (15 Bahman 1403)`)
console.log(`Got: ${d15_key}`)
console.log(`Match: ${d15_key === "2025-02-04" ? "✓ CORRECT" : "✗ WRONG"}`)

// Also test what happens if we use toISOString
console.log(`\nUsing toISOString: ${day15.toISOString().split('T')[0]}`)
console.log(`Difference: ${day15.toISOString().split('T')[0] !== d15_key ? "DIFFERENT!" : "Same"}`)
