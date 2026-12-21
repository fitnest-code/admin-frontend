'use client'

import { useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { cn } from '@/lib/utils'

export type SectionTab<K extends string> = {
  key: K
  label: string
  icon?: ComponentType<{ size?: number; className?: string; 'aria-hidden'?: boolean }>
}

/**
 * The one row of page sections (gym, customer, admin, partner, settings, FAQ): the tabs share the row and scroll when
 * they no longer fit, one underline slides to the open one, and hover tints only the label, not the whole cell.
 */
export function SectionTabs<K extends string>({
  tabs,
  active,
  onChange,
  label,
  stretch = true,
}: {
  tabs: SectionTab<K>[]
  active: K
  onChange: (key: K) => void
  /** Names the row for screen readers */
  label: string
  /** Share the full width (pages with many sections); false keeps each tab as wide as its label. */
  stretch?: boolean
}) {
  const navRef = useRef<HTMLElement>(null)
  const activeRef = useRef<HTMLButtonElement>(null)
  const [indicator, setIndicator] = useState<{ left: number; width: number; animate: boolean } | null>(null)

  // Measured, so the underline follows label widths and resizes; the open tab is scrolled into view.
  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const measure = (animate: boolean) => {
      const el = activeRef.current
      // Under the label, not the 4px gutter either side of it.
      setIndicator(el ? { left: el.offsetLeft + 4, width: el.offsetWidth - 8, animate } : null)
    }
    measure(indicator !== null)
    const observer = new ResizeObserver(() => measure(false))
    observer.observe(nav)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-measure when the open tab or the set of tabs changes
  }, [active, tabs.map((tab) => tab.key).join()])

  return (
    <div className="w-full border-b border-[#e6ebf0]">
      <nav ref={navRef} aria-label={label} className="relative -mb-px flex w-full gap-1 overflow-x-auto no-scrollbar">
        {tabs.map(({ key, label: text, icon: Icon }) => {
          const isActive = key === active
          return (
            <button
              key={key}
              ref={isActive ? activeRef : undefined}
              type="button"
              onClick={() => onChange(key)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group relative shrink-0 cursor-pointer px-1 pb-2 pt-1 text-center outline-none',
                stretch && 'flex-1',
              )}
            >
              <span
                className={cn(
                  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[6px] px-3 py-1.5 text-[13.5px] font-medium transition-colors duration-150',
                  'group-focus-visible:ring-2 group-focus-visible:ring-[#00b4cc]/40',
                  isActive
                    ? 'text-[#14234b]'
                    : 'text-[#476c8c] group-hover:bg-[#00b4cc]/[0.07] group-hover:text-[#14234b]',
                )}
              >
                {Icon ? <Icon size={15} aria-hidden className="shrink-0" /> : null}
                {text}
              </span>
              {/* A faint underline previews where the open one would go. */}
              {!isActive ? (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-x-1 bottom-0 h-0.5 scale-x-0 rounded-full bg-[#00b4cc]/35 transition-transform duration-200 group-hover:scale-x-100 motion-reduce:transition-none"
                />
              ) : null}
            </button>
          )
        })}
        {indicator ? (
          <span
            aria-hidden
            className={cn(
              'pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-[#00b4cc]',
              indicator.animate && 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none',
            )}
            style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
          />
        ) : null}
      </nav>
    </div>
  )
}
