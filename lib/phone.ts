export const AZ_PREFIX = '+994'
const DIGITS = 9

/** The 9 local digits of any Azerbaijani number as typed or pasted: "+994 50…", "99450…", "050…", "50…". */
export function localDigits(value: string | null | undefined): string {
  let digits = (value ?? '').replace(/\D/g, '')
  if (digits.startsWith('994') && digits.length > DIGITS) digits = digits.slice(3)
  else if (digits.startsWith('0') && digits.length > DIGITS) digits = digits.slice(1)
  return digits.slice(0, DIGITS)
}

/** The digits to show for a stored value. "+994…" is our own format, so its prefix is always cut, even mid-typing ("+9941" → "1"). */
export function storedDigits(value: string | null | undefined): string {
  return value?.startsWith(AZ_PREFIX) ? value.slice(AZ_PREFIX.length).replace(/\D/g, '').slice(0, DIGITS) : localDigits(value)
}

/** "501234567" → "50 123 45 67" */
export const formatLocal = (d: string) => [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ')

/** What a phone field stores: "+994501234567", or "" when nothing is typed. */
export const toAzPhone = (typed: string) => {
  const digits = localDigits(typed)
  return digits ? AZ_PREFIX + digits : ''
}

/** For tables: "+994509991123" → "+994 50 999 11 23"; anything else is shown as stored. */
export const displayAzPhone = (value: string | null | undefined) => {
  if (!value) return ''
  const digits = storedDigits(value)
  return digits.length === 9 ? `${AZ_PREFIX} ${formatLocal(digits)}` : value
}
