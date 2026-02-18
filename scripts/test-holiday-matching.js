// Test holiday date matching
const { format, startOfMonth, addDays, getDay } = require("date-fns-jalali")

console.log("=== Testing Holiday Date Matching ===\n")

// Simulate a holiday date: February 11, 2025 (22 Bahman 1403)
const holidayDate = "2025-02-11"
console.log("1. Holiday in database:", holidayDate)

// Create a Date object representing this holiday
const holidayDateObj = new Date(2025, 1, 11, 0, 0, 0, 0) // Feb 11, 2025
console.log("   Holiday Date object:", holidayDateObj.toISOString().split('T')[0])

// Extract date key using the same method as getDateKey()
const year = holidayDateObj.getFullYear()
const month = String(holidayDateObj.getMonth() + 1).padStart(2, "0")
const day = String(holidayDateObj.getDate()).padStart(2, "0")
const dateKey = `${year}-${month}-${day}`
console.log("   Extracted date key:", dateKey)
console.log("   Match:", dateKey === holidayDate ? "✓ CORRECT" : "✗ MISMATCH")

// Test with a Jalali date that should match
console.log("\n2. Testing Jalali date conversion:")
const currentMonth = new Date(2025, 1, 1, 0, 0, 0, 0) // February 2025
const monthStart = startOfMonth(currentMonth)
console.log("   Month start (Gregorian):", monthStart.toISOString().split('T')[0])
console.log("   Month start (Jalali):", format(monthStart, "yyyy/MM/dd"))

// Get day 22 of Bahman (should be Feb 11)
// In Jalali calendar, we need to find which day number corresponds to Feb 11
// Let's iterate through days to find it
let foundDay = null
for (let jalaliDay = 1; jalaliDay <= 30; jalaliDay++) {
  const testDate = addDays(monthStart, jalaliDay - 1)
  const testYear = testDate.getFullYear()
  const testMonth = String(testDate.getMonth() + 1).padStart(2, "0")
  const testDay = String(testDate.getDate()).padStart(2, "0")
  const testKey = `${testYear}-${testMonth}-${testDay}`
  
  if (testKey === holidayDate) {
    foundDay = jalaliDay
    console.log(`   Found! Jalali day ${jalaliDay} (${format(testDate, "yyyy/MM/dd")}) matches ${holidayDate}`)
    break
  }
}

if (!foundDay) {
  console.log("   Could not find matching Jalali day!")
}

// Test weekday for Feb 11, 2025
console.log("\n3. Testing weekday for Feb 11, 2025:")
const feb11 = new Date(2025, 1, 11, 0, 0, 0, 0)
const gregorianWeekday = feb11.getDay() // Native JavaScript: 0=Sun, 1=Mon, etc.
const jalaliWeekday = (gregorianWeekday + 1) % 7
const weekdays = ["ش", "ی", "د", "س", "چ", "پ", "ج"]
console.log("   Gregorian weekday:", gregorianWeekday, "(Tuesday in Gregorian)")
console.log("   Jalali weekday:", jalaliWeekday, "=", weekdays[jalaliWeekday])
console.log("   Expected: Tuesday = س (index 3)")
console.log("   Match:", jalaliWeekday === 3 ? "✓ CORRECT" : "✗ WRONG")
