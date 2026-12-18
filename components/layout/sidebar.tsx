'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { HugeiconsIcon } from '@hugeicons/react'
import { SidebarLeft01Icon } from '@hugeicons/core-free-icons'
import { NAV_SECTIONS, SETTINGS_ITEM, activeNavItem, type NavItem, type NavSection } from '@/lib/nav-config'
import { useGymStore } from '@/lib/store/gym-store'
import { useUIStore } from '@/lib/store/ui-store'
import { useRouter } from 'next/navigation'
import { ExitConfirmationModal } from '../gyms/modals/exit-confirmation-modal'

import { useT } from '@/lib/i18n'

interface SidebarProps {
  className?: string
  onCollapseChange?: (collapsed: boolean) => void
}

// Two parts, like the crnet-aspm shell: a fixed icon rail of sections, and a
// pane with the chosen section's pages. Collapsing only hides the pane.
export const RAIL_WIDTH = 64
export const PANE_WIDTH = 232

const EASE = 'ease-[cubic-bezier(0.22,1,0.36,1)]'

const sectionOf = (item: NavItem | undefined): NavSection | undefined =>
  item && NAV_SECTIONS.find((s) => s.items.includes(item))

export function Sidebar({ className }: SidebarProps) {
  const t = useT()
  const { sidebarCollapsed: collapsed, toggleSidebar } = useUIStore()
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  const pathname = usePathname()
  const { gymId, resetGym } = useGymStore()
  const router = useRouter()

  const current = useMemo(() => activeNavItem(pathname), [pathname])
  const routeSection = sectionOf(current)
  // The pane shows the section picked in the rail; a page change brings it back to the page's own section.
  const [viewKey, setViewKey] = useState(routeSection?.key ?? NAV_SECTIONS[0].key)
  useEffect(() => {
    if (routeSection) setViewKey(routeSection.key)
  }, [routeSection])
  const view = NAV_SECTIONS.find((s) => s.key === viewKey) ?? NAV_SECTIONS[0]

  const handleLinkClick = (e: React.MouseEvent, href: string) => {
    if (pathname === '/gyms/new' && gymId && href !== '/gyms/new') {
      e.preventDefault()
      setPendingHref(href)
      setShowExitConfirm(true)
    }
  }

  const handleConfirmExit = () => {
    resetGym()
    setShowExitConfirm(false)
    if (pendingHref) router.push(pendingHref)
  }

  const openSection = (section: NavSection) => {
    setViewKey(section.key)
    if (collapsed) toggleSidebar()
  }

  const railItem = (active: boolean) =>
    cn(
      `relative flex size-10 cursor-pointer items-center justify-center rounded-[12px] transition-[background-color,color,transform] duration-150 ${EASE} active:scale-[0.94] motion-reduce:active:scale-100`,
      active
        ? 'bg-[#00dbdb]/[0.14] text-[#008799] before:absolute before:top-[9px] before:bottom-[9px] before:-left-3 before:w-[3px] before:rounded-full before:bg-[#00b4cc]'
        : 'text-[#476c8c] hover:bg-[#f1f6f9] hover:text-[#14234b]',
    )

  const paneRow = (item: NavItem, row: number) => {
    const active = item === current
    return (
    <li key={item.key}>
      <Link
        href={item.href}
        onClick={(e) => handleLinkClick(e, item.href)}
        aria-current={active ? 'page' : undefined}
        tabIndex={collapsed ? -1 : undefined}
        style={collapsed ? undefined : { animation: `fn-pane-row-in 360ms cubic-bezier(0.22,1,0.36,1) ${40 + row * 22}ms both` }}
        className={cn(
          `group flex min-h-10 items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13.5px] leading-5 transition-[background-color,color,transform] duration-150 ${EASE} active:scale-[0.98] motion-reduce:!animate-none`,
          active
            ? 'bg-[#00dbdb]/[0.14] font-semibold text-[#14234b]'
            : 'font-medium text-[#476c8c] hover:bg-[#eef4f7] hover:text-[#14234b]',
        )}
      >
        <HugeiconsIcon
          icon={item.icon}
          size={18}
          strokeWidth={1.7}
          className={cn('shrink-0 transition-colors', active ? 'text-[#008799]' : 'text-[#476c8c]/80 group-hover:text-[#14234b]')}
        />
        <span className="truncate">{t.nav[item.labelKey]}</span>
      </Link>
    </li>
    )
  }

  return (
    <>
      <aside
        className={cn(
          `fixed top-0 left-0 z-50 hidden h-screen transition-[width] duration-300 ${EASE} motion-reduce:transition-none lg:flex`,
          className,
        )}
        style={{ width: collapsed ? RAIL_WIDTH : RAIL_WIDTH + PANE_WIDTH }}
        aria-label="Main navigation"
      >
        {/* Rail: never changes size or position. */}
        <div className="flex h-full shrink-0 flex-col items-center border-r border-[#011729]/[0.07] bg-white py-3.5" style={{ width: RAIL_WIDTH }}>
          <Link href="/" onClick={(e) => handleLinkClick(e, '/')} aria-label="FitNest" className="mb-5 flex size-10 items-center justify-center rounded-[12px]">
            <img src="/brand/fitnest-mark.svg" alt="" width={28} height={28} />
          </Link>

          <nav className="flex w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto [scrollbar-width:none]">
            {NAV_SECTIONS.map((section) => {
              const label = t.navSection[section.key]
              const active = view.key === section.key && !collapsed
              return (
                <button
                  key={section.key}
                  type="button"
                  onClick={() => openSection(section)}
                  title={label}
                  aria-label={label}
                  aria-pressed={active}
                  className={cn(railItem(active), !active && routeSection?.key === section.key && 'text-[#008799]')}
                >
                  <HugeiconsIcon icon={section.icon} size={21} strokeWidth={1.7} />
                </button>
              )
            })}
          </nav>

          <div className="mt-3 flex flex-col items-center gap-1.5">
            {collapsed && (
              <button type="button" onClick={toggleSidebar} title="Menyunu aç" aria-label="Menyunu aç" aria-expanded={false} className={railItem(false)}>
                <HugeiconsIcon icon={SidebarLeft01Icon} size={20} strokeWidth={1.7} className="rotate-180" />
              </button>
            )}
            <Link
              href={SETTINGS_ITEM.href}
              onClick={(e) => handleLinkClick(e, SETTINGS_ITEM.href)}
              title={t.nav[SETTINGS_ITEM.labelKey]}
              aria-label={t.nav[SETTINGS_ITEM.labelKey]}
              aria-current={current === SETTINGS_ITEM ? 'page' : undefined}
              className={railItem(current === SETTINGS_ITEM)}
            >
              <HugeiconsIcon icon={SETTINGS_ITEM.icon} size={20} strokeWidth={1.7} />
            </Link>
          </div>
        </div>

        {/* Pane: its content keeps a fixed width, so it is clipped, never squeezed, while it opens or closes. */}
        <div
          className={cn(
            `h-full overflow-hidden border-r bg-[#f7fafb] transition-[opacity,transform,box-shadow,border-color] duration-300 ${EASE} motion-reduce:transition-none`,
            collapsed
              ? 'pointer-events-none -translate-x-2.5 border-transparent opacity-0'
              : 'border-[#011729]/[0.07] opacity-100 shadow-[6px_0_28px_rgba(1,23,41,0.05)]',
          )}
          style={{ width: collapsed ? 0 : PANE_WIDTH }}
          inert={collapsed || undefined}
        >
          <div key={view.key} className="flex h-full flex-col" style={{ width: PANE_WIDTH }}>
            <header className="flex shrink-0 items-center justify-between gap-2 pt-[22px] pr-3 pb-3.5 pl-5">
              <h2 className="text-[18px] leading-[1.2] font-semibold tracking-[-0.02em] text-[#14234b]">{t.navSection[view.key]}</h2>
              <button
                type="button"
                onClick={toggleSidebar}
                title="Menyunu yığ"
                aria-label="Menyunu yığ"
                aria-expanded
                className="flex size-[30px] cursor-pointer items-center justify-center rounded-[8px] text-[#476c8c] transition-[background-color,color,transform] duration-150 hover:bg-[#eef4f7] hover:text-[#14234b] active:scale-90"
              >
                <HugeiconsIcon icon={SidebarLeft01Icon} size={18} strokeWidth={1.7} />
              </button>
            </header>

            <nav className="flex-1 overflow-y-auto px-3 pt-1 pb-5 [scrollbar-width:thin]">
              <ul className="grid gap-0.5">{view.items.map(paneRow)}</ul>
            </nav>
          </div>
        </div>
      </aside>

      {showExitConfirm && (
        <ExitConfirmationModal
          onConfirm={handleConfirmExit}
          onCancel={() => setShowExitConfirm(false)}
        />
      )}
    </>
  )
}
