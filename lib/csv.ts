/** One CSV cell, quoted. Text starting with = + - @ (or tab/CR) gets a ' prefix so Excel/Sheets show it
 * instead of running it as a formula; plain numbers and +994 phone numbers stay as they are. */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  const formula = /^[=+\-@\t\r]/.test(text) && !/^[+-]?[\d\s.,]+$/.test(text)
  return `"${(formula ? `'${text}` : text).replace(/"/g, '""')}"`
}

export const toCsv = (rows: unknown[][]) => rows.map((row) => row.map(csvCell).join(',')).join('\n')
