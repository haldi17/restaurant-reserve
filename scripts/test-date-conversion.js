// Test script to verify Jalali date conversion and weekday calculation
const { format, getDay, startOfMonth, addDays, getYear, getMonth, getDate } = require("date-fns-jalali")

console.log("=== Testing Jalali Date Conversion and Weekday Calculation ===\n")

// Test 1: Get today's date
const today = new Date()
console.log("1. Today's Gregorian date:", today.toISOString().split('T')[0])
console.log("   Today's Gregorian weekday (native):", today.getDay(), "(0=Sunday, 1=Monday, etc.)")

// Test 2: Format today in Jalali
const jalaliToday = format(today, "yyyy/MM/dd")
console.log("\n2. Today's Jalali date:", jalaliToday)

// Test 3: Get weekday using date-fns-jalali getDay()
const jalaliWeekday = getDay(today)
console.log("   Jalali weekday (getDay from date-fns-jalali):", jalaliWeekday)

// Test 4: Test a known date - February 11, 2025 (22 Bahman 1403)
const testDate = new Date(2025, 1, 11, 0, 0, 0, 0) // February 11, 2025
console.log("\n3. Test date: February 11, 2025 (should be 22 Bahman 1403)")
console.log("   Gregorian weekday (native):", testDate.getDay(), "(should be 2 = Tuesday)")
console.log("   Jalali weekday (getDay):", getDay(testDate))
console.log("   Jalali date:", format(testDate, "yyyy/MM/dd"))

// Test 5: Test current month start
const monthStart = startOfMonth(today)
console.log("\n4. Current month start:")
console.log("   Gregorian:", monthStart.toISOString().split('T')[0])
console.log("   Jalali:", format(monthStart, "yyyy/MM/dd"))
console.log("   Gregorian weekday (native):", monthStart.getDay())
console.log("   Jalali weekday (getDay):", getDay(monthStart))

// Test 6: Test weekday mapping
console.log("\n5. Weekday mapping:")
console.log("   Jalali weekdays array: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']")
console.log("   Index 0 = ش (Saturday)")
console.log("   Index 1 = ی (Sunday)")
console.log("   Index 2 = د (Monday)")
console.log("   Index 3 = س (Tuesday)")
console.log("   Index 4 = چ (Wednesday)")
console.log("   Index 5 = پ (Thursday)")
console.log("   Index 6 = ج (Friday)")

// Test 7: Check if getDay returns Jalali or Gregorian weekday
console.log("\n6. Verifying getDay() behavior:")
const knownWednesday = new Date(2025, 1, 5, 0, 0, 0, 0) // Feb 5, 2025 - should be Wednesday in Gregorian
console.log("   Known Wednesday (Feb 5, 2025):")
console.log("   Gregorian weekday (native getDay):", knownWednesday.getDay(), "(should be 3 = Wednesday)")
console.log("   Jalali weekday (date-fns-jalali getDay):", getDay(knownWednesday))
console.log("   Jalali date:", format(knownWednesday, "yyyy/MM/dd"))

// Test 8: Test date extraction
console.log("\n7. Testing date extraction for matching:")
const testDates = [
  new Date(2025, 1, 11, 0, 0, 0, 0), // Feb 11
  new Date(2025, 1, 11, 12, 30, 0, 0), // Feb 11 with time
  new Date(2025, 1, 11, 23, 59, 59, 999), // Feb 11 end of day
]

testDates.forEach((date, idx) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const dateKey = `${year}-${month}-${day}`
  console.log(`   Test ${idx + 1}: ${date.toISOString()} -> ${dateKey}`)
})
