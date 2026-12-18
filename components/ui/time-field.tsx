'use client'

import { useEffect, useRef, useState } from 'react'
import { Clock } from 'lucide-react'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { TIME_OPTIONS, parseTyped, toMinutes } from '@/lib/working-hours'
import { cn } from '@/lib/utils'

/** Index of the option closest to a time, for highlighting while typing. */
const nearest = (time: string) => {
  const target = toMinutes(time)
  let best = 0
  TIME_OPTIONS.forEach((t, i) => {
    if (Math.abs(toMinutes(t) - target) < Math.abs(toMinutes(TIME_OPTIONS[best]) - target)) best = i
  })
  return best
}

/** HH:MM field: type any time ("930", "21:45") or pick from the 15-minute list. */
export function TimeField({
  value,
  onChange,
  invalid = false,
  'aria-label': ariaLabel,
  className,
}: {
  value: string
  onChange: (value: string) => void
  invalid?: boolean
  'aria-label': string
  className?: string
}) {
  const [text, setText] = useState(value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(() => nearest(value))
  const wrapRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => setText(value), [value])

  // Keep the highlighted time centred in the list (next frame: the list mounts in a portal after opening).
  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const list = listRef.current
      const item = list?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      if (list && item) list.scrollTop = item.offsetTop - list.clientHeight / 2 + item.offsetHeight / 2
    })
    return () => cancelAnimationFrame(frame)
  }, [open, active])

  const commit = (next: string) => {
    setOpen(false)
    setText(next)
    if (next !== value) onChange(next)
  }

  // Typed text that isn't a time goes back to the last good value.
  const commitTyped = () => commit(parseTyped(text) ?? value)

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => Math.min(TIME_OPTIONS.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1))))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      // Arrow-picked option wins when the text was not edited; otherwise read the typed text.
      commit(open && text === value ? TIME_OPTIONS[active] : (parseTyped(text) ?? value))
    } else if (e.key === 'Escape' && open) {
      e.stopPropagation()
      setText(value)
      setOpen(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div ref={wrapRef} className={cn('relative w-[100px]', className)}>
          <input
            value={text}
            inputMode="numeric"
            maxLength={5}
            aria-label={ariaLabel}
            aria-invalid={invalid || undefined}
            aria-expanded={open}
            role="combobox"
            onFocus={(e) => {
              e.target.select()
              setActive(nearest(value))
              setOpen(true)
            }}
            onClick={() => setOpen(true)}
            onChange={(e) => {
              setText(e.target.value)
              const parsed = parseTyped(e.target.value)
              if (parsed) setActive(nearest(parsed))
              setOpen(true)
            }}
            onBlur={commitTyped}
            onKeyDown={onKeyDown}
            className={cn(
              'h-9 w-full rounded-[6px] border border-[#dfe5eb] bg-white pr-8 pl-3 text-[14px] text-[#14234b] tabular-nums transition-colors outline-none',
              'hover:border-[#c5d0da] focus:border-[#00b4cc] focus:ring-2 focus:ring-[#00b4cc]/15',
              invalid && 'border-[#e5484d] focus:border-[#e5484d] focus:ring-[#e5484d]/15',
            )}
          />
          <Clock size={14} aria-hidden className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[#94a3b8]" />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={4}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (wrapRef.current?.contains(e.target as Node)) e.preventDefault()
        }}
        className="w-[100px] rounded-[6px] border border-[#e6ebf0] bg-white p-1 shadow-[0_12px_32px_-12px_rgba(2,22,42,0.25)]"
      >
        <ul ref={listRef} role="listbox" aria-label={ariaLabel} className="relative max-h-56 overflow-y-auto">
          {TIME_OPTIONS.map((t, i) => (
            <li key={t}>
              <button
                type="button"
                role="option"
                aria-selected={t === value}
                data-index={i}
                tabIndex={-1}
                // mousedown keeps the input from blurring (and committing the typed text) first
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commit(t)}
                className={cn(
                  'flex h-8 w-full cursor-pointer items-center rounded-[4px] px-2.5 text-[13.5px] tabular-nums transition-colors',
                  t === value ? 'bg-[#00b4cc] font-semibold text-white' : i === active ? 'bg-[#f0f3f6] text-[#14234b]' : 'text-[#14234b] hover:bg-[#f4f8fa]',
                )}
              >
                {t}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
