'use client'

import type { ElementType } from 'react'
import { MoreVertical } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export type RowAction = { label: string; icon: ElementType; onSelect: () => void; danger?: boolean }

/** The "⋮" menu at the end of a table row. Clicks inside it never open the row. */
export function RowActionsMenu({ label, actions }: { label: string; actions: RowAction[] }) {
  return (
    <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={label}
            className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] outline-none transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b] focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 data-[state=open]:bg-[#f4f8fa] data-[state=open]:text-[#14234b]"
          >
            <MoreVertical size={18} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={6}
          className="min-w-[176px] rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white p-1.5 shadow-[0_16px_36px_-16px_rgba(2,22,42,0.3)]"
        >
          {actions.map(({ label: itemLabel, icon: Icon, onSelect, danger }) => (
            <DropdownMenuItem
              key={itemLabel}
              onSelect={onSelect}
              className={cn(
                'flex h-9 cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 text-[13px]',
                danger ? 'text-[#c62a2f] focus:bg-[#e5484d]/10 focus:text-[#c62a2f]' : 'text-[#14234b] focus:bg-[#00b4cc]/10 focus:text-[#14234b]',
              )}
            >
              <Icon size={15} />
              {itemLabel}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
