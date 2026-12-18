'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, QrCode, X } from 'lucide-react'
import { downloadBlob } from '@/lib/download'

type QrStatus = 'loading' | 'ready' | 'error'

/** The gym's entrance QR code: preview and download as PNG. */
export function GymQrModal({ gymId, gymName, onClose }: { gymId: string | number; gymName: string; onClose: () => void }) {
  // Drawn by catalog-backend and cached by the browser for a day, so the download below reuses the same bytes.
  const src = `/api/admin/v1/gyms/${encodeURIComponent(String(gymId))}/qr.png`
  const [status, setStatus] = useState<QrStatus>('loading')
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  async function download() {
    if (status !== 'ready') return
    setDownloading(true)
    try {
      const response = await fetch(src)
      if (!response.ok) throw new Error(`QR answered ${response.status}`)
      const blob = await response.blob()
      downloadBlob(`${gymName.replace(/\s+/g, '_')}_qr.png`, blob, blob.type || 'image/png')
    } catch (error) {
      console.error('QR download failed', error)
    } finally {
      setDownloading(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[999999] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px] animate-in fade-in duration-200"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gym-qr-title"
    >
      <div className="flex w-full max-w-[360px] flex-col gap-5 rounded-[12px] border border-[#e6ebf0] bg-white p-5 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="gym-qr-title" className="text-[16px] font-semibold text-[#14234b]">QR kod</h2>
            <p className="mt-0.5 truncate text-[13px] text-[#476c8c]" title={gymName}>{gymName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Bağla"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex aspect-square w-full items-center justify-center rounded-[8px] border border-[#e6ebf0] bg-[#fafbfc] p-4">
          {status !== 'error' && (
            // eslint-disable-next-line @next/next/no-img-element -- authenticated API image, not a static asset for next/image
            <img
              src={src}
              alt={`${gymName} QR kodu`}
              onLoad={() => setStatus('ready')}
              onError={() => setStatus('error')}
              className={status === 'ready' ? 'size-full object-contain' : 'hidden'}
            />
          )}
          {status === 'loading' && <span className="size-full animate-pulse rounded-[6px] bg-[#eef1f4]" aria-label="Yüklənir" />}
          {status === 'error' && (
            <div className="flex flex-col items-center gap-2 text-center text-[13px] text-[#476c8c]">
              <QrCode size={28} className="text-[#94a3b8]" />
              QR kodu yükləmək olmadı. Pəncərəni bağlayıb yenidən açın.
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={download}
          disabled={status !== 'ready' || downloading}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] bg-[#00b4cc] text-[14px] font-semibold text-white transition-colors hover:bg-[#009fb5] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download size={16} />
          {downloading ? 'Yüklənir…' : 'PNG yüklə'}
        </button>
      </div>
    </div>,
    document.body,
  )
}
