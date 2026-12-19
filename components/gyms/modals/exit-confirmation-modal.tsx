'use client'

import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from '../wizard/wizard-ui'

interface ExitConfirmationModalProps {
  /** Leave and keep the draft on this device. */
  onKeep: () => void
  /** Leave and throw the draft away. */
  onDiscard: () => void
  onCancel: () => void
}

export function ExitConfirmationModal({ onKeep, onDiscard, onCancel }: ExitConfirmationModalProps) {
  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onCancel()
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [onCancel])

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-[#0b1a2b]/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="exit-draft-title" className="w-full max-w-[440px] overflow-hidden rounded-[6px] border border-[#e6ebf0] bg-white shadow-[0_24px_60px_-20px_rgba(2,22,42,0.35)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#eef1f4] px-5 py-4">
          <h2 id="exit-draft-title" className="text-[16px] font-semibold text-[#14234b]">Yaratmanı sonra davam etdirin?</h2>
          <button type="button" onClick={onCancel} aria-label="Bağla" className="flex size-8 cursor-pointer items-center justify-center rounded-[4px] text-[#476c8c] transition-colors hover:bg-[#f0f3f6] hover:text-[#14234b]">
            <X size={18} />
          </button>
        </div>
        <p className="px-5 py-4 text-[14px] leading-6 text-[#476c8c]">
          Zal hələ yaradılmayıb. Qaralama bu cihazda saxlanılacaq və «Zallar» səhifəsindən davam edə bilərsiniz. Yüklədiyiniz şəkilləri yenidən seçməli olacaqsınız.
        </p>
        <div className="flex flex-col-reverse gap-3 border-t border-[#eef1f4] bg-[#fafbfc] px-5 py-4 sm:flex-row sm:justify-between">
          <button type="button" onClick={onDiscard} className={cn(SECONDARY_BUTTON, 'border-[#e5484d]/40 text-[#c62a2f] hover:border-[#e5484d] hover:bg-[#e5484d]/[0.05]')}>
            Qaralamanı sil
          </button>
          <button type="button" onClick={onKeep} className={cn(PRIMARY_BUTTON, 'min-w-[180px]')}>
            Qaralama kimi saxla
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
