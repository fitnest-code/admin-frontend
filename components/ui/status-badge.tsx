import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** What a status means, not its colour; the colour follows from it. */
export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'brand' | 'violet' | 'neutral'

const TONES: Record<StatusTone, string> = {
  success: 'bg-[#30a46c]/[0.13] text-[#1e7a4e] dark:text-[#5bd197]',
  warning: 'bg-[#f5a524]/[0.15] text-[#a15c00] dark:text-[#f5c26b]',
  danger: 'bg-[#e5484d]/[0.11] text-[#c62a2f] dark:text-[#ff8589]',
  info: 'bg-[#3e63dd]/[0.11] text-[#3451b2] dark:text-[#9db1ff]',
  brand: 'bg-[#00b4cc]/[0.13] text-[#007a85] dark:text-[#33c9dd]',
  violet: 'bg-[#8e4ec6]/[0.12] text-[#6e3a9e] dark:text-[#c9a2f0]',
  neutral: 'bg-[#011729]/[0.06] text-[#476c8c] dark:bg-white/10 dark:text-[#a8bfcf]',
}

const BASE =
  'inline-flex h-[26px] w-fit max-w-full shrink-0 items-center gap-1.5 rounded-[6px] px-[9px] text-[12px] leading-none font-medium whitespace-nowrap [&>svg]:size-3.5 [&>svg]:shrink-0'

/** The badge look for elements that must stay buttons (e.g. a status you can change). */
export const statusBadgeClass = (tone: StatusTone) => cn(BASE, TONES[tone])

/** Dot in the tone's colour, for menus listing statuses. */
export const STATUS_DOT: Record<StatusTone, string> = {
  success: 'bg-[#30a46c]',
  warning: 'bg-[#f5a524]',
  danger: 'bg-[#e5484d]',
  info: 'bg-[#3e63dd]',
  brand: 'bg-[#00b4cc]',
  violet: 'bg-[#8e4ec6]',
  neutral: 'bg-[#94979c]',
}

/** Rectangular status label, as in the crnet-aspm tables. */
export function StatusBadge({
  tone,
  children,
  icon,
  className,
  title,
}: {
  tone: StatusTone
  children: ReactNode
  icon?: ReactNode
  className?: string
  title?: string
}) {
  return (
    <span
      title={title}
      className={cn(statusBadgeClass(tone), className)}
    >
      {icon}
      <span className="truncate">{children}</span>
    </span>
  )
}
