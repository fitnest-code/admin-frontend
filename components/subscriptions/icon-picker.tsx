'use client'

import { useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { HugeiconsIcon } from '@hugeicons/react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useT } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { SERVICE_ICONS, ServiceIcon, isCustomIcon, serviceIcon } from './plan-face'

/** Picks a service's icon; "auto" leaves it to the words of the service. */
export function IconPicker({
  text,
  value,
  onChange,
  onFile,
  large,
}: {
  text: string
  value?: string
  onChange: (key?: string) => void
  /** Takes a checked file and returns the value to keep (an uploaded address, or a local preview). */
  onFile: (file: File) => Promise<string>
  large?: boolean
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const pick = (key?: string) => {
    onChange(key)
    setOpen(false)
  }

  async function upload(file: File) {
    const problem = await checkIconFile(file)
    if (problem) {
      toast.error(t.subscriptions[problem])
      return
    }
    setUploading(true)
    try {
      pick(await onFile(file))
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : t.subscriptions.iconUploadFailed)
    } finally {
      setUploading(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={t.subscriptions.chooseIcon}
          title={t.subscriptions.chooseIcon}
          className={cn(
            'flex shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#00b4cc]/10',
            large ? 'size-10 border border-[rgb(1_23_41/0.12)] hover:border-[#00b4cc]' : 'size-8',
          )}
        >
          <ServiceIcon text={text} picked={value} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[272px] rounded-[6px] p-2">
        <button
          type="button"
          onClick={() => pick(undefined)}
          aria-pressed={!value}
          className={cn(
            'mb-1.5 flex h-8 w-full cursor-pointer items-center gap-2 rounded-[4px] px-2 text-[13px] text-[#14234b] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#eef3f6]',
            !value && 'bg-[#00b4cc]/10 font-medium hover:bg-[#00b4cc]/15',
          )}
        >
          <HugeiconsIcon icon={serviceIcon(text)} size={16} className="text-[#00a3b8]" />
          {t.subscriptions.iconAuto}
        </button>
        <div className="grid grid-cols-6 gap-1">
          {isCustomIcon(value) && (
            <button
              type="button"
              aria-pressed
              aria-label={t.subscriptions.uploadedIcon}
              title={t.subscriptions.uploadedIcon}
              onClick={() => setOpen(false)}
              className="flex size-10 cursor-pointer items-center justify-center rounded-[4px] bg-[#00b4cc]/15 ring-1 ring-[#00b4cc]"
            >
              <ServiceIcon text={text} picked={value} />
            </button>
          )}
          {Object.entries(SERVICE_ICONS).map(([key, { icon, label }]) => (
            <button
              key={key}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={value === key}
              onClick={() => pick(key)}
              className={cn(
                'flex size-10 cursor-pointer items-center justify-center rounded-[4px] text-[#476c8c] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#eef3f6] hover:text-[#14234b]',
                value === key && 'bg-[#00b4cc]/15 text-[#00a3b8] ring-1 ring-[#00b4cc] hover:bg-[#00b4cc]/20 hover:text-[#00a3b8]',
              )}
            >
              <HugeiconsIcon icon={icon} size={18} />
            </button>
          ))}
        </div>
        <label
          className={cn(
            'mt-2 flex cursor-pointer flex-col items-center gap-0.5 rounded-[4px] border border-dashed border-[rgb(1_23_41/0.18)] px-3 py-2.5 text-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:border-[#00b4cc] hover:bg-[#00b4cc]/5 focus-within:ring-2 focus-within:ring-[#00b4cc]/40',
            uploading && 'pointer-events-none opacity-60',
          )}
        >
          <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#14234b]">
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} className="text-[#00a3b8]" />}
            {t.subscriptions.uploadIcon}
          </span>
          <span className="text-[11px] text-[#94a3b8]">{t.subscriptions.iconRules}</span>
          <input
            type="file"
            accept={ICON_TYPES.join(',')}
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) upload(file)
            }}
          />
        </label>
      </PopoverContent>
    </Popover>
  )
}

/** Same rules as catalog-backend's ServiceIconValidator, checked first so a bad file never leaves the browser. */
export const ICON_TYPES = ['image/png', 'image/webp']
const ICON_MAX_BYTES = 200 * 1024

async function checkIconFile(file: File): Promise<'iconBadType' | 'iconTooLarge' | 'iconBadSize' | null> {
  if (!ICON_TYPES.includes(file.type)) return 'iconBadType'
  if (file.size > ICON_MAX_BYTES) return 'iconTooLarge'
  try {
    const { width, height, close } = await createImageBitmap(file).then((b) => ({ width: b.width, height: b.height, close: () => b.close() }))
    close()
    return width < 24 || height < 24 || width > 1024 || height > 1024 ? 'iconBadSize' : null
  } catch {
    return 'iconBadType'
  }
}

