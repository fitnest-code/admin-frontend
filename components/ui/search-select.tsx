'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { matchesSearch } from '@/lib/search'


/** A form dropdown in the admin style, with a search box for long lists (cities, districts). */
export function SearchSelect({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder = 'Axtar...',
  emptyText = 'Heç nə tapılmadı',
  invalid = false,
  'aria-label': ariaLabel,
  className,
}: {
  value: string
  onChange: (value: string) => void
  options: readonly string[]
  placeholder: string
  searchPlaceholder?: string
  emptyText?: string
  invalid?: boolean
  'aria-label'?: string
  /** Trigger overrides, e.g. a smaller height in dense forms. */
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  // A saved value that is no longer in the list still shows and stays selectable.
  const all = useMemo(() => (value && !options.includes(value) ? [value, ...options] : [...options]), [options, value])
  const shown = useMemo(() => all.filter((o) => matchesSearch(query, o)), [all, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(Math.max(0, all.indexOf(value)))
  }, [open, all, value])

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() =>
      listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' }),
    )
    return () => cancelAnimationFrame(frame)
  }, [open, active])

  const pick = (option: string) => {
    onChange(option)
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.min(shown.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1))))
    } else if (e.key === 'Enter' && shown[active]) {
      e.preventDefault()
      pick(shown[active])
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-invalid={invalid || undefined}
          className={cn(
            'flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-[6px] border border-[#dfe5eb] bg-white px-3.5 text-left text-[14px] font-medium outline-none',
            'transition-[border-color,box-shadow] hover:border-[#c9d3dc] focus-visible:border-[#00b4cc] focus-visible:ring-3 focus-visible:ring-[#00b4cc]/15',
            open && 'border-[#00b4cc] ring-3 ring-[#00b4cc]/15',
            invalid && 'border-[#e5484d] hover:border-[#e5484d]',
            className,
          )}
        >
          <span className={cn('truncate', value ? 'text-[#14234b]' : 'font-normal text-[#94a3b8]')}>{value || placeholder}</span>
          <ChevronDown size={16} className={cn('shrink-0 text-[#64748b] transition-transform', open && 'rotate-180')} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={4}
        onKeyDown={onKeyDown}
        className="w-[var(--radix-popover-trigger-width)] rounded-[6px] border border-[#e6ebf0] bg-white p-1 shadow-[0_12px_32px_-12px_rgba(2,22,42,0.25)]"
      >
        <label className="mb-1 flex h-9 items-center gap-2 rounded-[4px] border border-[#eef1f4] bg-[#fafbfc] px-2.5 focus-within:border-[#00b4cc]">
          <Search size={14} className="shrink-0 text-[#94a3b8]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-full w-full bg-transparent text-[13.5px] text-[#14234b] outline-none placeholder:text-[#94a3b8]"
          />
        </label>
        <ul ref={listRef} role="listbox" aria-label={ariaLabel ?? placeholder} className="max-h-64 overflow-y-auto">
          {shown.length === 0 ? (
            <li className="px-2.5 py-3 text-center text-[13px] text-[#94a3b8]">{emptyText}</li>
          ) : (
            shown.map((option, i) => {
              const selected = option === value
              return (
                <li key={option}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-index={i}
                    tabIndex={-1}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => pick(option)}
                    className={cn(
                      'flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-[4px] px-2.5 text-left text-[13.5px] transition-colors',
                      i === active ? 'bg-[#f0f3f6]' : '',
                      selected ? 'font-semibold text-[#00808f]' : 'text-[#14234b]',
                    )}
                  >
                    <span className="truncate">{option}</span>
                    {selected ? <Check size={15} className="shrink-0 text-[#00b4cc]" /> : null}
                  </button>
                </li>
              )
            })
          )}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
