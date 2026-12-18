'use client'

import { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDown01Icon, Logout03Icon, SidebarLeft01Icon } from '@hugeicons/core-free-icons'
import { NAV_SECTIONS, SETTINGS_ITEM, activeNavItem, type NavItem, type NavSection } from '@/lib/nav-config'
import { useGymStore } from '@/lib/store/gym-store'
import { useUIStore } from '@/lib/store/ui-store'
import { useRouter } from 'next/navigation'
import { ExitConfirmationModal } from '../gyms/modals/exit-confirmation-modal'

import { useT } from '@/lib/i18n'
import { useLogout } from '@/lib/auth/use-logout'

interface SidebarProps {
  className?: string
  onCollapseChange?: (collapsed: boolean) => void
}

// One sidebar: each section is a row that opens in place, its pages hang off a tree line.
// Collapsed, only the section icons stay; clicking one opens the sidebar on it.
export const SIDEBAR_WIDTH = 256
export const SIDEBAR_COLLAPSED_WIDTH = 64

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
  const logout = useLogout()

  const current = useMemo(() => activeNavItem(pathname), [pathname])
  const routeSection = sectionOf(current)
  // Several sections can be open; moving to a page opens its section.
  const [open, setOpen] = useState<Set<string>>(() => new Set(routeSection ? [routeSection.key] : [NAV_SECTIONS[0].key]))
  useEffect(() => {
    if (routeSection) setOpen((prev) => (prev.has(routeSection.key) ? prev : new Set(prev).add(routeSection.key)))
  }, [routeSection])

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

  const onSection = (section: NavSection) => {
    if (collapsed) {
      toggleSidebar()
      setOpen((prev) => new Set(prev).add(section.key))
      return
    }
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(section.key)) next.delete(section.key)
      else next.add(section.key)
      return next
    })
  }

  const row = (active: boolean) =>
    cn(
      `group relative flex h-10 w-full cursor-pointer items-center gap-3 rounded-[10px] px-[11px] text-left text-[13.5px] leading-5 transition-[background-color,color,transform] duration-150 ${EASE} active:scale-[0.98] motion-reduce:active:scale-100`,
      active ? 'bg-[#00dbdb]/[0.14] font-semibold text-[#14234b]' : 'font-medium text-[#476c8c] hover:bg-[#eef4f7] hover:text-[#14234b]',
      // Collapsed: a 40px square around the icon, so highlights stay inside the strip.
      collapsed && 'w-10',
    )
  // Labels keep their width and fade, so nothing squeezes while the sidebar resizes.
  const label = cn('truncate transition-opacity duration-200', collapsed && 'pointer-events-none opacity-0')

  return (
    <>
      <aside
        className={cn(
          `fixed top-0 left-0 z-50 hidden h-screen flex-col overflow-hidden border-r border-[#011729]/[0.07] bg-white transition-[width] duration-300 ${EASE} motion-reduce:transition-none lg:flex`,
          className,
        )}
        style={{ width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH }}
        aria-label="Main navigation"
      >
        <div className="flex h-[68px] shrink-0 items-center justify-between pr-3 pl-[18px]" style={{ width: SIDEBAR_WIDTH }}>
          <Link href="/" onClick={(e) => handleLinkClick(e, '/')} aria-label="FitNest" className="flex items-center gap-2.5">
            <img src="/brand/fitnest-mark.svg" alt="" width={28} height={28} />
            <span className={cn(label, 'text-[17px] font-semibold tracking-[-0.02em] text-[#14234b]')}>FitNest</span>
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            title="Menyunu yığ"
            aria-label="Menyunu yığ"
            aria-expanded={!collapsed}
            tabIndex={collapsed ? -1 : undefined}
            className={cn(
              'flex size-[30px] cursor-pointer items-center justify-center rounded-[8px] text-[#476c8c] transition-[background-color,color,opacity,transform] duration-150 hover:bg-[#eef4f7] hover:text-[#14234b] active:scale-90',
              collapsed && 'pointer-events-none opacity-0',
            )}
          >
            <HugeiconsIcon icon={SidebarLeft01Icon} size={18} strokeWidth={1.7} />
          </button>
        </div>

        <nav className="flex-1 overflow-x-hidden overflow-y-auto px-3 pb-4 [scrollbar-width:thin]">
          <ul className="grid gap-0.5" style={{ width: SIDEBAR_WIDTH - 24 }}>
            {NAV_SECTIONS.map((section) => {
              const name = t.navSection[section.key]
              const isOpen = open.has(section.key) && !collapsed
              const holdsPage = routeSection?.key === section.key
              return (
                <li key={section.key}>
                  <button
                    type="button"
                    onClick={() => onSection(section)}
                    title={collapsed ? name : undefined}
                    aria-expanded={isOpen}
                    className={cn(row(collapsed && holdsPage), holdsPage && 'text-[#14234b]')}
                  >
                    <HugeiconsIcon
                      icon={section.icon}
                      size={20}
                      strokeWidth={1.7}
                      className={cn('shrink-0', holdsPage ? 'text-[#008799]' : 'text-[#476c8c]/85 group-hover:text-[#14234b]')}
                    />
                    <span className={cn(label, 'flex-1')}>{name}</span>
                    <HugeiconsIcon
                      icon={ArrowDown01Icon}
                      size={16}
                      strokeWidth={1.8}
                      className={cn(label, 'shrink-0 text-[#476c8c]/70 transition-transform duration-300', isOpen && 'rotate-180')}
                    />
                  </button>
                  <div className="fn-tree-shell" data-open={isOpen} inert={!isOpen || undefined}>
                    <ul className="fn-tree">
                      {section.items.map((item) => {
                        const active = item === current
                        return (
                          <li key={item.key}>
                            <Link
                              href={item.href}
                              onClick={(e) => handleLinkClick(e, item.href)}
                              aria-current={active ? 'page' : undefined}
                              className={cn(row(active), '!h-9 !px-2.5')}
                            >
                              <span className="truncate">{t.nav[item.labelKey]}</span>
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-[#011729]/[0.07] px-3 py-3" style={{ width: SIDEBAR_WIDTH }}>
          <div className="grid gap-0.5" style={{ width: SIDEBAR_WIDTH - 24 }}>
            {collapsed && (
              <button type="button" onClick={toggleSidebar} title="Menyunu aç" aria-label="Menyunu aç" aria-expanded={false} className={row(false)}>
                <HugeiconsIcon icon={SidebarLeft01Icon} size={20} strokeWidth={1.7} className="shrink-0 rotate-180" />
              </button>
            )}
            <Link
              href={SETTINGS_ITEM.href}
              onClick={(e) => handleLinkClick(e, SETTINGS_ITEM.href)}
              title={collapsed ? t.nav[SETTINGS_ITEM.labelKey] : undefined}
              aria-current={current === SETTINGS_ITEM ? 'page' : undefined}
              className={row(current === SETTINGS_ITEM)}
            >
              <HugeiconsIcon
                icon={SETTINGS_ITEM.icon}
                size={20}
                strokeWidth={1.7}
                className={cn('shrink-0', current === SETTINGS_ITEM ? 'text-[#008799]' : 'text-[#476c8c]/85')}
              />
              <span className={label}>{t.nav[SETTINGS_ITEM.labelKey]}</span>
            </Link>
            <button
              type="button"
              onClick={logout}
              title={collapsed ? t.common.exit : undefined}
              className={cn(row(false), 'hover:bg-[#dc2626]/[0.08] hover:text-[#dc2626]')}
            >
              <HugeiconsIcon icon={Logout03Icon} size={20} strokeWidth={1.7} className="shrink-0 text-[#476c8c]/85 group-hover:text-[#dc2626]" />
              <span className={label}>{t.common.exit}</span>
            </button>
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
