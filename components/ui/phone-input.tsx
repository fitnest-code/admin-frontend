'use client'

import { cn } from '@/lib/utils'
import { AZ_PREFIX, formatLocal, storedDigits, toAzPhone } from '@/lib/phone'


/**
 * Phone field with a fixed +994 in front: only the 9 local digits are typed.
 * The value goes out as "+994501234567", or "" when empty.
 */
export function PhoneInput({
  value,
  onChange,
  invalid = false,
  disabled = false,
  placeholder = '50 123 45 67',
  className,
  id,
  'aria-label': ariaLabel,
}: {
  value: string | null | undefined
  onChange: (value: string) => void
  invalid?: boolean
  disabled?: boolean
  placeholder?: string
  className?: string
  id?: string
  'aria-label'?: string
}) {
  return (
    <div
      className={cn(
        'flex h-11 w-full items-stretch overflow-hidden rounded-[6px] border border-[#dfe5eb] bg-white transition-[border-color,box-shadow] hover:border-[#c9d3dc] focus-within:border-[#00b4cc] focus-within:ring-3 focus-within:ring-[#00b4cc]/15',
        invalid && 'border-[#e5484d] hover:border-[#e5484d] focus-within:border-[#e5484d] focus-within:ring-[#e5484d]/15',
        disabled && 'cursor-not-allowed bg-[#f6f8fa]',
        className,
      )}
    >
      <span className="flex shrink-0 items-center border-r border-[#eef1f4] bg-[#f6f8fa] px-3 text-[14px] font-medium text-[#476c8c] tabular-nums select-none">
        {AZ_PREFIX}
      </span>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        value={formatLocal(storedDigits(value))}
        onChange={(e) => onChange(toAzPhone(e.target.value))}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent px-3 text-[14px] font-medium text-[#14234b] tabular-nums outline-none placeholder:font-normal placeholder:text-[#94a3b8] disabled:cursor-not-allowed"
      />
    </div>
  )
}
