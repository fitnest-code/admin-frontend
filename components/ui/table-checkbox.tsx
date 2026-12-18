import type { MouseEvent } from 'react'
import { cn } from '@/lib/utils'

/** Table selection checkbox (crnet-aspm TableCheckbox): a real input under a drawn box. */
export function TableCheckbox({
  checked = false,
  indeterminate = false,
  disabled = false,
  onChange,
  onClick,
  'aria-label': ariaLabel,
}: {
  checked?: boolean
  indeterminate?: boolean
  disabled?: boolean
  onChange?: () => void
  onClick?: (event: MouseEvent) => void
  'aria-label'?: string
}) {
  const mixed = indeterminate && !checked
  return (
    <label
      className={cn('fn-checkbox', checked && 'is-checked', mixed && 'is-indeterminate', disabled && 'is-disabled')}
      onClick={onClick}
    >
      <input
        type="checkbox"
        aria-label={ariaLabel}
        aria-checked={mixed ? 'mixed' : checked}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        ref={(node) => {
          if (node) node.indeterminate = mixed
        }}
      />
      <span aria-hidden="true" className="fn-checkbox-box">
        {checked ? (
          <svg fill="none" width="11" height="11" viewBox="0 0 12 12">
            <path d="M2.5 6.2L4.8 8.5L9.5 3.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
          </svg>
        ) : mixed ? (
          <svg fill="none" width="11" height="11" viewBox="0 0 12 12">
            <path d="M2.5 6h7" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
          </svg>
        ) : null}
      </span>
    </label>
  )
}
