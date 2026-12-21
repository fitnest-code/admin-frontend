'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/lib/i18n'

/** The one search box of the admin: lists, tabs, dialogs. `className` only sizes it (e.g. a max width). */
export function ListSearch({ value, onChange, placeholder, className }: { value: string; onChange: (value: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={cn('relative min-w-[240px] flex-1', className)}>
      <Search size={16} className="absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        maxLength={100}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-[40px] w-full rounded-[8px] border border-[rgb(1_23_41/0.1)] bg-card pr-4 pl-11 text-[13px] font-medium outline-none transition-[border-color,box-shadow] duration-150 hover:border-[rgb(1_23_41/0.22)] focus:border-[#00B4CC] focus:shadow-[0_0_0_3px_rgb(0_180_204/0.12)]"
      />
    </div>
  )
}

/** The list pages' sort menu. */
export function SortMenu<T extends string>({
  title,
  value,
  options,
  onChange,
}: {
  title: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button type="button" aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen((o) => !o)} className="fn-select">
        {options.find((o) => o.value === value)?.label ?? title}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="listbox" className="fn-menu is-right right-0 w-64">
          <p className="fn-menu-head">{title}</p>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={value === o.value}
              onClick={() => {
                onChange(o.value)
                setOpen(false)
              }}
              className="fn-menu-item"
            >
              <Check size={14} className={cn('fn-menu-check', value !== o.value && 'opacity-0')} />
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** The list pages' filter menu: "All {label}" plus one option per value. */
export function FilterMenu<T extends string | number>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  selected: T | null
  onChange: (v: T | null) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const t = useT()

  useEffect(() => {
    function handleMouseDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }

    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [])

  const current = options.find((option) => option.value === selected)

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((prev) => !prev)}
        type="button"
        aria-expanded={open}
        className="fn-select"
      >
        {current ? current.label : label}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="listbox" className="fn-menu is-right right-0 w-64">
          <button
            onClick={() => {
              onChange(null)
              setOpen(false)
            }}
            role="option"
              aria-selected={selected === null}
              className="fn-menu-item"
          >
            <Check size={14} className={cn('fn-menu-check', !(selected === null) && 'opacity-0')} />
            {t.lists.allOf.replace('{label}', label)}
          </button>
          {options.map((option) => (
            <button
              key={option.value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              role="option"
              aria-selected={selected === option.value}
              className="fn-menu-item"
            >
              <Check size={14} className={cn('fn-menu-check', !(selected === option.value) && 'opacity-0')} />
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** FilterMenu that keeps several values: each option toggles, and the menu stays open while picking. */
export function MultiFilterMenu<T extends string | number>({
  label,
  options,
  selected,
  onChange,
}: {
  label: string
  options: readonly { value: T; label: string }[]
  selected: readonly T[]
  onChange: (v: T[]) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const t = useT()

  useEffect(() => {
    function handleMouseDown(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }

    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [])

  const picked = options.filter((option) => selected.includes(option.value))
  const caption = picked.length === 0 ? label : picked.length === 1 ? picked[0].label : `${label} (${picked.length})`

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((prev) => !prev)} type="button" aria-expanded={open} className="fn-select">
        {caption}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="listbox" aria-multiselectable className="fn-menu is-right right-0 w-64">
          <button onClick={() => onChange([])} role="option" aria-selected={selected.length === 0} className="fn-menu-item">
            <Check size={14} className={cn('fn-menu-check', selected.length !== 0 && 'opacity-0')} />
            {t.lists.allOf.replace('{label}', label)}
          </button>
          {options.map((option) => {
            const on = selected.includes(option.value)
            return (
              <button
                key={option.value}
                onClick={() => onChange(on ? selected.filter((v) => v !== option.value) : [...selected, option.value])}
                role="option"
                aria-selected={on}
                className="fn-menu-item"
              >
                <Check size={14} className={cn('fn-menu-check', !on && 'opacity-0')} />
                {option.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
