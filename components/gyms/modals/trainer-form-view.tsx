'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject, type ChangeEvent } from 'react'
import { Check, ChevronDown, ImagePlus, Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { PhoneInput } from '@/components/ui/phone-input'
import { isAzMobile, isEmail, isPersonName } from '@/lib/validators'
import { AlertCircle } from 'lucide-react'
import { FIELD, FIELD_ERROR, Field, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../wizard/wizard-ui'

export type TrainerForm = { name: string; surname: string; phone: string; email: string }
type Option = { id: number; name: string }
type Errors = Partial<Record<keyof TrainerForm | 'photo', string>>

/** Everything the window checks before saving; messages are shown under the fields. */
function validate(form: TrainerForm, photoMissing: boolean): Errors {
  const errors: Errors = {}
  const nameError = (value: string, empty: string) =>
    !value.trim() ? empty : !isPersonName(value) ? 'Yalnız hərflər, 2–50 simvol' : undefined
  errors.name = nameError(form.name, 'Ad daxil edilməlidir')
  errors.surname = nameError(form.surname, 'Soyad daxil edilməlidir')
  if (form.phone && !isAzMobile(form.phone)) errors.phone = 'Düzgün mobil nömrə daxil edin'
  if (form.email.trim() && !isEmail(form.email)) errors.email = 'Düzgün e-poçt daxil edin'
  if (photoMissing) errors.photo = 'Məşqçi şəkli seçilməlidir'
  return Object.fromEntries(Object.entries(errors).filter(([, v]) => v)) as Errors
}

/** Several-choice dropdown: chosen items show as removable tags, the list stays open while picking. */
function MultiPicker({
  options,
  selected,
  onToggle,
  placeholder,
  emptyText,
  disabled = false,
  showTags = true,
  summary,
}: {
  options: Option[]
  selected: Set<number>
  onToggle: (id: number) => void
  placeholder: string
  emptyText: string
  disabled?: boolean
  showTags?: boolean
  summary?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape, true)
    }
  }, [open])

  const chosen = options.filter((o) => selected.has(o.id))

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className={cn(FIELD, 'flex h-auto min-h-11 cursor-pointer items-center justify-between gap-2 py-1.5 text-left', open && 'border-[#00b4cc] ring-3 ring-[#00b4cc]/15')}
      >
        <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {showTags && chosen.length ? (
            chosen.map((o) => (
              <span key={o.id} className="inline-flex h-7 items-center gap-1 rounded-[4px] bg-[#00b4cc]/10 pr-1 pl-2 text-[12.5px] font-medium text-[#006b79]">
                {o.name}
                <span
                  role="button"
                  tabIndex={-1}
                  aria-label={`${o.name} sil`}
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggle(o.id)
                  }}
                  className="flex size-5 items-center justify-center rounded-[3px] text-[#006b79]/70 hover:bg-[#00b4cc]/15 hover:text-[#006b79]"
                >
                  <X size={12} />
                </span>
              </span>
            ))
          ) : (
            <span className={cn('py-1', summary ? 'text-[#14234b]' : 'font-normal text-[#94a3b8]')}>{summary ?? placeholder}</span>
          )}
        </span>
        <ChevronDown size={16} className={cn('shrink-0 text-[#94a3b8] transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div role="listbox" aria-multiselectable className="absolute top-[calc(100%+6px)] left-0 z-50 max-h-[232px] w-full overflow-y-auto rounded-[6px] border border-[#e6ebf0] bg-white p-1.5 shadow-[0_16px_36px_-16px_rgba(2,22,42,0.3)]">
          {options.length ? (
            options.map((o) => {
              const on = selected.has(o.id)
              return (
                <button
                  key={o.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => onToggle(o.id)}
                  className={cn('flex h-9 w-full cursor-pointer items-center gap-2.5 rounded-[4px] px-2.5 text-left text-[13px] text-[#14234b] transition-colors hover:bg-[#00b4cc]/10', on && 'font-medium')}
                >
                  <span className={cn('flex size-4 shrink-0 items-center justify-center rounded-[4px] border', on ? 'border-[#00b4cc] bg-[#00b4cc] text-white' : 'border-[#cbd5e1] bg-white')}>
                    {on && <Check size={11} strokeWidth={3} />}
                  </span>
                  {o.name}
                </button>
              )
            })
          ) : (
            <p className="px-2.5 py-3 text-center text-[13px] text-[#94a3b8]">{emptyText}</p>
          )}
        </div>
      )}
    </div>
  )
}

/** The add / edit trainer window: photo on the left, details on the right, actions in a footer. */
export function TrainerFormView({
  title,
  form,
  setForm,
  fileRef,
  onPhotoChange,
  preview,
  categories,
  selectedCategoryIds,
  onToggleCategory,
  lessonTypes,
  selectedLessonTypeIds,
  onToggleLessonType,
  lessonTypeSummary,
  onSubmit,
  onClose,
  busy,
  saveDisabled = false,
  requirePhoto = false,
  children,
}: {
  title: string
  form: TrainerForm
  setForm: (form: TrainerForm) => void
  fileRef: RefObject<HTMLInputElement | null>
  onPhotoChange: (e: ChangeEvent<HTMLInputElement>) => void
  preview: string | null
  categories: Option[]
  selectedCategoryIds: Set<number>
  onToggleCategory: (id: number) => void
  lessonTypes: Option[]
  selectedLessonTypeIds: Set<number>
  onToggleLessonType: (id: number) => void
  lessonTypeSummary?: string
  onSubmit: (e: FormEvent) => void
  onClose: () => void
  busy: boolean
  saveDisabled?: boolean
  requirePhoto?: boolean
  /** Extra layers drawn over the window (cropper, result toast). */
  children?: ReactNode
}) {
  useEffect(() => {
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose()
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [busy, onClose])

  const noCategory = selectedCategoryIds.size === 0
  const [errors, setErrors] = useState<Errors>({})

  const update = (field: keyof TrainerForm, value: string) => {
    setForm({ ...form, [field]: value })
    if (errors[field]) setErrors(({ [field]: _gone, ...rest }) => rest)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(form, requirePhoto && !preview)
    setErrors(found)
    if (Object.keys(found).length) return
    onSubmit(e)
  }

  useEffect(() => {
    if (preview) setErrors(({ photo: _gone, ...rest }) => rest)
  }, [preview])

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#0b1a2b]/50 p-4 font-sans backdrop-blur-[2px] animate-in fade-in duration-200">
      <div role="dialog" aria-modal="true" aria-labelledby="trainer-form-title" className="flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-[6px] border border-[#e6ebf0] bg-white shadow-[0_24px_60px_-20px_rgba(2,22,42,0.35)] animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between gap-3 border-b border-[#eef1f4] px-6 py-4">
          <h2 id="trainer-form-title" className="text-[17px] font-semibold text-[#14234b]">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Bağla" className="flex size-8 cursor-pointer items-center justify-center rounded-[4px] text-[#64748b] transition-colors hover:bg-[#f0f3f6] hover:text-[#14234b]">
            <X size={18} />
          </button>
        </div>

        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 gap-6 overflow-y-auto px-6 py-6 md:grid-cols-[200px_1fr]">
            <div className="flex flex-col gap-2">
              <span className="text-[13px] leading-5 font-medium text-[#476c8c]">
                Şəkil{requirePhoto ? <span className="ml-0.5 text-[#e5484d]">*</span> : null}
              </span>
              <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp" className="hidden" onChange={onPhotoChange} />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={cn(
                  'group relative flex aspect-square w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-[6px] transition-colors',
                  preview ? 'border border-[#e6ebf0]' : 'border border-dashed border-[#d6dde4] bg-[#fafbfc] hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.04]',
                  errors.photo && 'border-[#e5484d] bg-[#e5484d]/[0.03]',
                )}
              >
                {preview ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 flex h-9 items-center justify-center gap-1.5 bg-[#0b1a2b]/55 text-[12.5px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                      <ImagePlus size={14} /> Şəkli dəyiş
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex size-10 items-center justify-center rounded-[6px] bg-white text-[#00a3b8] shadow-sm">
                      <ImagePlus size={20} />
                    </span>
                    <span className="text-[13px] font-medium text-[#14234b]">Şəkil yüklə</span>
                  </>
                )}
              </button>
              {errors.photo ? (
                <span role="alert" className="flex items-center gap-1 text-[12px] font-medium text-[#c62a2f]">
                  <AlertCircle size={12} /> {errors.photo}
                </span>
              ) : (
                <span className="text-[12px] text-[#94a3b8]">JPG, PNG və ya WEBP · maks. 20MB</span>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Ad" required error={errors.name}>
                  <input value={form.name} maxLength={50} autoComplete="given-name" aria-invalid={Boolean(errors.name) || undefined} onChange={(e) => update('name', e.target.value)} placeholder="Məs: Aysel" className={cn(FIELD, errors.name && FIELD_ERROR)} />
                </Field>
                <Field label="Soyad" required error={errors.surname}>
                  <input value={form.surname} maxLength={50} autoComplete="family-name" aria-invalid={Boolean(errors.surname) || undefined} onChange={(e) => update('surname', e.target.value)} placeholder="Məs: Quliyeva" className={cn(FIELD, errors.surname && FIELD_ERROR)} />
                </Field>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] leading-5 font-medium text-[#476c8c]">Kateqoriya</span>
                <MultiPicker options={categories} selected={selectedCategoryIds} onToggle={onToggleCategory} placeholder="Kateqoriya seçin" emptyText="Kateqoriya tapılmadı" />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] leading-5 font-medium text-[#476c8c]">
                  Dərs növü <span className="font-normal text-[#94a3b8]">(istəyə bağlı)</span>
                </span>
                <MultiPicker
                  options={lessonTypes}
                  selected={selectedLessonTypeIds}
                  onToggle={onToggleLessonType}
                  disabled={noCategory}
                  showTags={false}
                  summary={!noCategory && selectedLessonTypeIds.size ? lessonTypeSummary : undefined}
                  placeholder={noCategory ? 'Əvvəlcə kateqoriya seçin' : 'Dərs növü seçin'}
                  emptyText="Bu kateqoriyalar üçün dərs növü tapılmadı"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Telefon nömrəsi" error={errors.phone}>
                  <PhoneInput value={form.phone} onChange={(value) => update('phone', value)} invalid={Boolean(errors.phone)} />
                </Field>
                <Field label="E-poçt" error={errors.email}>
                  <input inputMode="email" autoComplete="email" value={form.email} aria-invalid={Boolean(errors.email) || undefined} onChange={(e) => update('email', e.target.value)} placeholder="aysel@gmail.com" className={cn(FIELD, errors.email && FIELD_ERROR)} />
                </Field>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#eef1f4] bg-[#fafbfc] px-6 py-4">
            <button type="button" onClick={onClose} disabled={busy} className={cn(SECONDARY_BUTTON, 'min-w-[140px]')}>
              Ləğv et
            </button>
            <button type="submit" disabled={busy || saveDisabled} className={cn(PRIMARY_BUTTON, 'min-w-[140px]')}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              Yadda saxla
            </button>
          </div>
        </form>
      </div>
      {children}
    </div>
  )
}
