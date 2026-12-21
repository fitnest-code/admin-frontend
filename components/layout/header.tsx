'use client'

import { useState, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { HugeiconsIcon } from '@hugeicons/react'
import { ArrowDown01Icon, Logout03Icon, Menu01Icon, Notification01Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPut, apiPatch } from '@/lib/api/client'
import { useAuthStore } from '@/lib/store/auth-store'
import { useUIStore } from '@/lib/store/ui-store'
import { NAV_ITEMS, activeNavItem } from '@/lib/nav-config'
import { cn } from '@/lib/utils'
import { useI18nStore, useT } from '@/lib/i18n'
import { useLanguages } from '@/lib/query/use-languages'
import { useLogout } from '@/lib/auth/use-logout'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'

// Same flags and names as the landing site's language menu.
const LANGUAGE_META: Record<string, { label: string; flag: string }> = {
  AZ: { label: 'Azərbaycan', flag: '/images/flags/az.webp' },
  EN: { label: 'English', flag: '/images/flags/en.svg' },
  RU: { label: 'Русский', flag: '/images/flags/ru.svg' },
}

const GYM_ROLES = new Set(['ROLE_GYM_SUPER_ADMIN', 'ROLE_GYM_ADMIN', 'GYM_SUPER_ADMIN', 'GYM_ADMIN'])

/** Header controls share one shape: 40px square-ish box, quiet border, teal on hover and while open. */
export const CONTROL =
  'flex h-10 cursor-pointer items-center justify-center rounded-[6px] border border-[rgb(1_23_41/0.1)] bg-white text-[#14234b] transition-colors outline-none hover:border-[#00b4cc] hover:bg-[#00b4cc]/10 focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 data-[state=open]:border-[#00b4cc] data-[state=open]:bg-[#00b4cc]/10'

/** The panel under a header control. */
const PANEL = 'rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white p-1.5 shadow-[0_16px_36px_-16px_rgba(2,22,42,0.3)]'

type AdminNotification = { id: number; title: string; body: string; createdAt: string; isRead: boolean; targetType?: string; targetId?: number }

function Flag({ code, size = 22 }: { code: string; size?: number }) {
  const meta = LANGUAGE_META[code]
  return (
    <span
      className="relative shrink-0 overflow-hidden rounded-full bg-[#eef3f6] outline outline-1 -outline-offset-1 outline-[#e5e6f2]"
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny local flag, no optimisation needed */}
      {meta && <img src={meta.flag} alt="" className="size-full object-cover" />}
    </span>
  )
}

/** "14:05" today, "12.12 14:05" otherwise (numeric, since short month names render oddly for az); unparseable is shown as sent. */
function formatWhen(value: string, locale: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const sameDay = date.toDateString() === new Date().toDateString()
  return new Intl.DateTimeFormat(locale, sameDay ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date)
}

export function Header() {
  const t = useT()
  const queryClient = useQueryClient()
  const router = useRouter()
  const pathname = usePathname()
  const user = useAuthStore((state) => state.user)
  const logout = useLogout()
  const isGymAdmin = GYM_ROLES.has(user?.role?.toUpperCase() ?? '')

  const mobileSidebarOpen = useUIStore((state) => state.mobileSidebarOpen)
  const setMobileSidebarOpen = useUIStore((state) => state.setMobileSidebarOpen)
  const toggleMobileSidebar = useUIStore((state) => state.toggleMobileSidebar)

  const { languages } = useLanguages()
  const [currentLang, setCurrentLang] = useState<string>('AZ')

  const [notifications, setNotifications] = useState<AdminNotification[]>([])
  const [unreadCount, setUnreadCount] = useState<number>(0)
  const [notificationsOpen, setNotificationsOpen] = useState<boolean>(false)

  const fetchUnreadCount = async () => {
    try {
      setUnreadCount(await apiGet<number>('/notifications/unread-count'))
    } catch (err) {
      console.error('Failed to fetch unread count:', err)
    }
  }

  const fetchNotifications = async () => {
    try {
      const res = await apiGet<{ items?: AdminNotification[] }>('/api/v2/notifications', { params: { page: 0, size: 20 } })
      setNotifications(res?.items || [])
    } catch (err) {
      console.error('Failed to fetch notifications:', err)
    }
  }

  const handleMarkAsRead = async (id: number, wasRead: boolean) => {
    if (wasRead) return
    try {
      await apiPatch(`/notifications/${id}/read`)
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
      setUnreadCount((prev) => Math.max(0, prev - 1))
    } catch (err) {
      console.error('Failed to mark notification as read:', err)
    }
  }

  const handleMarkAllAsRead = async () => {
    try {
      await apiPatch('/notifications/read-all')
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnreadCount(0)
    } catch (err) {
      console.error('Failed to mark all as read:', err)
    }
  }

  useEffect(() => {
    fetchUnreadCount()
    const interval = setInterval(fetchUnreadCount, 30000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (notificationsOpen) fetchNotifications()
  }, [notificationsOpen])

  useEffect(() => {
    apiGet<any>('/me/language')
      .then((res) => {
        const data = res?.data || res
        if (data?.code) {
          const code = String(data.code).toUpperCase()
          setCurrentLang(code)
          localStorage.setItem('fitnest-language', code)
          useI18nStore.getState().setLocale(code as any)
        }
      })
      .catch(() => {})
  }, [])

  const handleLangChange = async (code: string) => {
    if (code === currentLang) return
    try {
      await apiPut('/me/language', { language: code })
      setCurrentLang(code)
      localStorage.setItem('fitnest-language', code)
      useI18nStore.getState().setLocale(code as any)
      await queryClient.invalidateQueries()
    } catch (err) {
      console.error('Failed to change language:', err)
    }
  }

  const name = user?.name || (user?.role === 'SUPER_ADMIN' ? 'Owner' : 'Admin')
  const initials =
    user?.name
      ?.split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') ?? 'AS'
  const dateLocale = currentLang === 'EN' ? 'en-GB' : currentLang.toLowerCase()

  return (
    <header className="relative mx-4 mt-4 flex h-16 items-center justify-between gap-3 rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white px-3 sm:mx-6 sm:mt-6 sm:px-4">
      <div className="flex min-w-0 items-center gap-2">
        {!isGymAdmin && (
          <button
            type="button"
            onClick={toggleMobileSidebar}
            aria-label="Menu"
            aria-expanded={mobileSidebarOpen}
            className={cn(CONTROL, 'w-10 lg:hidden')}
          >
            <HugeiconsIcon icon={Menu01Icon} size={20} strokeWidth={1.7} />
          </button>
        )}
        <Link
          href="/profile"
          title={name}
          className="flex min-w-0 items-center gap-3 rounded-[6px] py-1 pr-3 pl-1 transition-colors outline-none hover:bg-[#eef3f6] focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-[#00b4cc]/12 text-[13px] font-semibold text-[#008799]">{initials}</span>
          <span className="hidden truncate text-sm font-medium text-[#14234b] sm:block">{name}</span>
        </Link>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t.notifications.viewOpen}
              className="relative flex size-10 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors outline-none hover:bg-[#eef3f6] hover:text-[#14234b] focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 data-[state=open]:bg-[#00b4cc]/10 data-[state=open]:text-[#008799]"
            >
              <HugeiconsIcon icon={Notification01Icon} size={22} strokeWidth={1.6} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ef4444] px-1 text-[10px] leading-none font-semibold text-white tabular-nums ring-2 ring-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={10} className={cn(PANEL, 'flex w-[380px] max-w-[calc(100vw-2rem)] flex-col p-0')}>
            <div className="flex items-center justify-between gap-3 border-b border-[rgb(1_23_41/0.08)] px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap text-[#14234b]">
                {t.notifications.title}
                {unreadCount > 0 && (
                  <span title={`${unreadCount} ${t.notifications.unread}`} className="rounded-[4px] bg-[#00b4cc]/12 px-1.5 py-0.5 text-[11px] font-semibold text-[#008799] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </p>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllAsRead}
                  title={t.notifications.markAllAsRead}
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-[4px] px-2 text-xs whitespace-nowrap font-medium text-[#008799] transition-colors outline-none hover:bg-[#00b4cc]/10 focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40"
                >
                  <HugeiconsIcon icon={Tick02Icon} size={14} strokeWidth={2} />
                  {t.notifications.markAllAsRead}
                </button>
              )}
            </div>
            <ul className="max-h-[380px] overflow-y-auto p-1.5">
              {notifications.length === 0 ? (
                <li className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-[#94a3b8]">
                  <HugeiconsIcon icon={Notification01Icon} size={24} strokeWidth={1.5} />
                  {t.notifications.noNotifications}
                </li>
              ) : (
                notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        void handleMarkAsRead(n.id, n.isRead)
                        if (n.targetType === 'BOL_ODE') {
                          setNotificationsOpen(false)
                          router.push(`/odenisler/birbank-bol-ode/${n.targetId}`)
                        } else if (n.targetType === 'ABB_BNPL') {
                          setNotificationsOpen(false)
                          router.push(`/odenisler/abb-bol-ode/${n.targetId}`)
                        }
                      }}
                      className={cn(
                        'flex w-full cursor-pointer gap-3 rounded-[4px] px-2.5 py-2.5 text-left transition-colors outline-none hover:bg-[#eef3f6] focus-visible:bg-[#eef3f6]',
                        !n.isRead && 'bg-[#00b4cc]/[0.06]',
                      )}
                    >
                      <span aria-hidden className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.isRead ? 'bg-transparent' : 'bg-[#00b4cc]')} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn('line-clamp-1 text-[13px] text-[#14234b]', !n.isRead && 'font-semibold')}>{n.title}</span>
                          <span className="shrink-0 text-[11px] text-[#94a3b8] tabular-nums">{formatWhen(n.createdAt, dateLocale)}</span>
                        </span>
                        <span className="line-clamp-2 text-[13px] leading-5 text-[#476c8c]">{n.body}</span>
                      </span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`${t.common.language}: ${LANGUAGE_META[currentLang]?.label ?? currentLang}`}
              className={cn(CONTROL, 'group gap-2 pr-2.5 pl-2')}
            >
              <Flag code={currentLang} />
              <span className="hidden text-sm font-semibold sm:inline">{currentLang}</span>
              <HugeiconsIcon icon={ArrowDown01Icon} size={14} strokeWidth={2} className="transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={10} className={cn(PANEL, 'w-[196px]')}>
            {languages.map((code) => {
              const active = code === currentLang
              return (
                <DropdownMenuItem
                  key={code}
                  onSelect={() => void handleLangChange(code)}
                  className={cn(
                    'flex h-10 cursor-pointer items-center gap-3 rounded-[4px] px-2.5 text-sm text-[#14234b] focus:bg-[#00b4cc]/10 focus:text-[#14234b]',
                    active && 'bg-[#00b4cc]/15 font-semibold',
                  )}
                >
                  <Flag code={code} />
                  <span className="flex-1">{LANGUAGE_META[code]?.label ?? code}</span>
                  {active && <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2} className="text-[#008799]" />}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Gym admins have no sidebar, so their way out stays here; everyone else logs out from the sidebar. */}
        {isGymAdmin && (
          <button
            type="button"
            onClick={logout}
            className={cn(CONTROL, 'gap-2 px-3 text-[#dc2626] hover:border-[#dc2626] hover:bg-[#dc2626]/10 focus-visible:ring-[#dc2626]/30')}
          >
            <HugeiconsIcon icon={Logout03Icon} size={18} strokeWidth={1.7} />
            <span className="hidden text-sm font-medium sm:inline">{t.common.exit}</span>
          </button>
        )}
      </div>

      {/* Phones and tablets: the menu opens under the header; it carries the way out because the sidebar is hidden there. */}
      {mobileSidebarOpen && (
        <>
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMobileSidebarOpen(false)} />
          <div className="absolute top-[72px] right-0 left-0 z-50 max-h-[70vh] overflow-y-auto rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white p-3 shadow-[0_16px_36px_-16px_rgba(2,22,42,0.3)] lg:hidden">
            <ul className="grid grid-cols-2 gap-2" role="list">
              {NAV_ITEMS.map((item) => {
                const isActive = activeNavItem(pathname) === item
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileSidebarOpen(false)}
                      aria-current={isActive ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-[4px] border px-3 py-2.5 transition-colors',
                        isActive ? 'border-[#00b4cc] bg-[#00b4cc]/10 text-[#14234b]' : 'border-transparent bg-[#f5f8fa] text-[#14234b] hover:bg-[#eef3f6]',
                      )}
                    >
                      <HugeiconsIcon icon={item.icon} size={18} strokeWidth={1.7} className="shrink-0" />
                      <span className="truncate text-[13px] leading-none font-medium">{t.nav[item.labelKey]}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            <button
              type="button"
              onClick={logout}
              className="mt-3 flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[4px] border border-[rgb(1_23_41/0.1)] text-sm font-medium text-[#dc2626] transition-colors hover:border-[#dc2626] hover:bg-[#dc2626]/10"
            >
              <HugeiconsIcon icon={Logout03Icon} size={18} strokeWidth={1.7} />
              {t.common.exit}
            </button>
          </div>
        </>
      )}
    </header>
  )
}
