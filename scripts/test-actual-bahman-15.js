// Test to find the actual Gregorian date for 15 Bahman
const { format, startOfMonth, addDays } = require("date-fns-jalali")

console.log("=== Finding Actual 15 Bahman Dates ===\n")

// According to online converters:
// 15 Bahman 1403 = February 4, 2025
// 15 Bahman 1404 = February 4, 2026

// Let's find what date corresponds to 15 Bahman by working backwards
const expectedDates = {
  1403: "2025-02-04",
  1404: "2026-02-04",
  1405: "2027-02-04",
}

Object.keys(expectedDates).forEach(jalaliYear => {
  const expectedGregorian = expectedDates[jalaliYear]
  const [year, month, day] = expectedGregorian.split("-").map(Number)
  
  console.log(`\n--- Jalali Year ${jalaliYear} ---`)
  console.log(`Expected Gregorian: ${expectedGregorian}`)
  
  // Create the expected date
  const expectedDate = new Date(year, month - 1, day, 0, 0, 0, 0)
  console.log(`Expected date object: ${expectedDate.toISOString()}`)
  console.log(`Expected date local: ${expectedDate.toString()}`)
  
  // Check what Jalali date this corresponds to
  const jalaliDate = format(expectedDate, "yyyy/MM/dd")
  console.log(`Jalali date: ${jalaliDate}`)
  
  // Now find the month start for this Jalali month
  const monthStart = startOfMonth(expectedDate)
  console.log(`Month start (from startOfMonth): ${monthStart.toISOString()}`)
  console.log(`Month start local: ${monthStart.toString()}`)
  console.log(`Month start Jalali: ${format(monthStart, "yyyy/MM/dd")}`)
  
  // Calculate how many days from month start
  const daysDiff = Math.round((expectedDate.getTime() - monthStart.getTime()) / (1000 * 60 * 60 * 24))
  console.log(`Days from month start: ${daysDiff}`)
  
  // Now try to get day 15 using addDays
  const day15 = addDays(monthStart, 14) // Day 1 + 14 = Day 15
  console.log(`\nDay 15 using addDays(monthStart, 14):`)
  console.log(`  ISO: ${day15.toISOString()}`)
  console.log(`  Local: ${day15.toString()}`)
  console.log(`  Jalali: ${format(day15, "yyyy/MM/dd")}`)
  
  // Extract date key
  const d15_year = day15.getFullYear()
  const d15_month = String(day15.getMonth() + 1).padStart(2, "0")
  const d15_day = String(day15.getDate()).padStart(2, "0")
  const d15_key = `${d15_year}-${d15_month}-${d15_day}`
  console.log(`  Date key: ${d15_key}`)
  console.log(`  Expected: ${expectedGregorian}`)
  console.log(`  Match: ${d15_key === expectedGregorian ? "✓ CORRECT" : "✗ WRONG"}`)
  
  // Try normalizing monthStart first
  const normalizedMonthStart = new Date(
    monthStart.getFullYear(),
    monthStart.getMonth(),
    monthStart.getDate(),
    0, 0, 0, 0
  )
  console.log(`\nNormalized month start: ${normalizedMonthStart.toISOString()}`)
  console.log(`Normalized month start local: ${normalizedMonthStart.toString()}`)
  
  const day15_normalized = addDays(normalizedMonthStart, 14)
  console.log(`Day 15 from normalized month start:`)
  console.log(`  ISO: ${day15_normalized.toISOString()}`)
  console.log(`  Local: ${day15_normalized.toString()}`)
  console.log(`  Jalali: ${format(day15_normalized, "yyyy/MM/dd")}`)
  
  const d15n_year = day15_normalized.getFullYear()
  const d15n_month = String(day15_normalized.getMonth() + 1).padStart(2, "0")
  const d15n_day = String(day15_normalized.getDate()).padStart(2, "0")
  const d15n_key = `${d15n_year}-${d15n_month}-${d15n_day}`
  console.log(`  Date key: ${d15n_key}`)
  console.log(`  Expected: ${expectedGregorian}`)
  console.log(`  Match: ${d15n_key === expectedGregorian ? "✓ CORRECT" : "✗ WRONG"}`)
  
  // Try adding one more day
  const day15_plus1 = addDays(normalizedMonthStart, 15)
  const d15p1_year = day15_plus1.getFullYear()
  const d15p1_month = String(day15_plus1.getMonth() + 1).padStart(2, "0")
  const d15p1_day = String(day15_plus1.getDate()).padStart(2, "0")
  const d15p1_key = `${d15p1_year}-${d15p1_month}-${d15p1_day}`
  console.log(`\nDay 16 (addDays + 15) date key: ${d15p1_key}`)
  console.log(`  Match with expected: ${d15p1_key === expectedGregorian ? "✓ THIS IS THE ISSUE!" : "No"}`)
})
