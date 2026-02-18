/**
 * Format a number with thousand separators (comma)
 * @param value - Number or string to format
 * @returns Formatted string with thousand separators (e.g., "1,000,000")
 */
export function formatNumberWithSeparator(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return ""
  
  // Remove any existing separators and parse
  const numStr = String(value).replace(/,/g, "")
  const num = parseFloat(numStr)
  
  if (isNaN(num)) return ""
  
  // Format with thousand separators
  return num.toLocaleString("en-US")
}

/**
 * Parse a formatted number string back to a numeric value
 * Removes thousand separators and returns the numeric value
 * @param value - Formatted string (e.g., "1,000,000")
 * @returns Numeric value or empty string
 */
export function parseFormattedNumber(value: string): string {
  if (!value) return ""
  
  // Remove all non-digit characters except decimal point
  const cleaned = value.replace(/[^\d.]/g, "")
  
  return cleaned
}

/**
 * Format a number for display with thousand separators
 * Used for displaying prices/amounts
 */
export function formatMoney(value: number | string | null | undefined): string {
  return formatNumberWithSeparator(value)
}
