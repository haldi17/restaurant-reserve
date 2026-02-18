// Test weekday conversion from Gregorian to Jalali
console.log("=== Testing Weekday Conversion ===\n")

const gregorianWeekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const jalaliWeekdays = ["ش", "ی", "د", "س", "چ", "پ", "ج"] // Saturday, Sunday, Monday, Tuesday, Wednesday, Thursday, Friday

console.log("Gregorian weekday -> Jalali weekday conversion:")
for (let greg = 0; greg < 7; greg++) {
  const jalali = (greg + 1) % 7
  console.log(`  ${gregorianWeekdays[greg]} (${greg}) -> ${jalaliWeekdays[jalali]} (${jalali})`)
}

console.log("\nVerification:")
console.log("  Today (Wednesday) - Gregorian weekday: 3")
console.log("  Converted to Jalali: (3 + 1) % 7 =", (3 + 1) % 7, "=", jalaliWeekdays[(3 + 1) % 7], "(Wednesday)")
