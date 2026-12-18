'use client'

import { TablePagination } from '@/components/ui/table-pagination'
import { useState, useEffect, useMemo } from 'react'
import { Plus, Pencil, Trash2, X, Check, Upload, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { HugeiconsIcon } from '@hugeicons/react'
import { PLAN_ORDER, PLAN_SURFACE, PlanFace, SERVICE_ICONS, ServiceIcon, isUploadedIcon, planFeatures, planTier, serviceIcon } from './plan-face'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { toast } from 'sonner'
import { type SubPackage, type PriceTier, type SubStatus } from '@/lib/subscription-data'
import { useSubscriptions } from '@/lib/query/use-subscriptions'
import { ConfirmDeleteModal } from '../gyms/modals/confirm-delete-modal'
import { SuccessAnimationModal } from '../ui/success-animation-modal'
import { useT } from '@/lib/i18n'
import { useLanguages } from '@/lib/query/use-languages'
import { apiGet, apiRequest } from '@/lib/api/client'

const PAGE_SIZE = 8

function buildEmptyServiceTranslations(languages: string[], primaryLang: string) {
  return Object.fromEntries(languages.filter((l) => l !== primaryLang).map((l) => [l, {} as Record<string, string>]))
}

function buildBenefitTranslationPayload(
  targetId: string,
  services: string[],
  translations: Record<string, Record<string, string>>,
  languages: string[],
  primaryLang: string,
) {
  const payload: any[] = []
  languages
    .filter((lang) => lang !== primaryLang)
    .forEach((lang) => {
      services.forEach((primarySrv) => {
        if (translations[lang]?.[primarySrv]) {
          payload.push({
            entityType: 'PLANBENEFIT',
            entityId: `${targetId}_${primarySrv}`,
            fieldName: 'description',
            languageCode: lang,
            fieldValue: translations[lang][primarySrv],
          })
        }
      })
    })
  return payload
}

function formatDuration(duration: string, t: any) {
  if (!duration) return ''
  const trimmed = duration.trim()
  const match = trimmed.match(/^(\d+)\s*ay$/i)
  if (match) {
    const num = parseInt(match[1], 10)
    if (t?.subscriptions?.month) {
      if (t.subscriptions.month === 'month') {
        return `${num} ${num === 1 ? 'month' : 'months'}`
      }
      if (t.subscriptions.month === 'месяц') {
        if (num === 1) return `1 месяц`
        if (num >= 2 && num <= 4) return `${num} месяца`
        return `${num} месяцев`
      }
      return `${num} ${t.subscriptions.month}`
    }
  }
  return duration
}

// ── Entry limit select ────────────────────────────────────────────────────────

// ── Package Form Modal ────────────────────────────────────────────────────────
function PackageFormModal({
  initial,
  onSave,
  onClose,
  existingNames = [],
  onError,
}: {
  initial?: SubPackage
  onSave: (pkg: Omit<SubPackage, 'id'>, translations: Record<string, Record<string, string>>) => void
  onClose: () => void
  existingNames?: string[]
  onError?: (msg: string) => void
}) {
  const t = useT()
  const { languages } = useLanguages()
  const primaryLang = languages.includes('AZ') ? 'AZ' : (languages[0] ?? 'AZ')
  const { addBenefit, deleteBenefit, updateTranslations } = useSubscriptions()
  const [activeTab, setActiveTab] = useState<string>(primaryLang)
  const [translations, setTranslations] = useState<Record<string, Record<string, string>>>(() => buildEmptyServiceTranslations(languages, primaryLang))
  const [editingServiceIdx, setEditingServiceIdx] = useState<number | null>(null)
  const [editingServiceValue, setEditingServiceValue] = useState<string>('')

  const STATIC_PACKAGES = ['Bronze', 'Silver', 'Gold', 'Platinum']
  const defaultAvailable = STATIC_PACKAGES.find((p) => !existingNames.includes(p)) || 'Bronze'
  const [name, setName] = useState(initial?.name || defaultAvailable)
  const [priceTiers, setPriceTiers] = useState<PriceTier[]>(
    initial?.priceTiers?.length
      ? [...initial.priceTiers].sort((a, b) => months(a.duration) - months(b.duration))
      : [{ duration: '1 ay', price: 50, discountPrice: 45 }],
  )
  const [entryLimit] = useState(initial?.entryLimit ? `${initial.entryLimit} ${t.subscriptions.entryLimit}` : `12 ${t.subscriptions.entryLimit}`)
  const [services, setServices] = useState<string[]>(initial?.services ?? [])
  const [serviceInput, setServiceInput] = useState('')
  const [serviceIcons, setServiceIcons] = useState<Record<string, string>>(initial?.serviceIcons ?? {})
  const [newServiceIcon, setNewServiceIcon] = useState<string | undefined>()
  const [status, setStatus] = useState<SubStatus>(initial?.status ?? 'active')

  useEffect(() => {
    setActiveTab(primaryLang)
    setTranslations(buildEmptyServiceTranslations(languages, primaryLang))
  }, [languages, primaryLang])

  useEffect(() => {
    if (!initial?.id || initial.id.startsWith('temp') || initial.id.startsWith('sub-')) return

    languages
      .filter((lang) => lang !== primaryLang)
      .forEach((lang) => {
        apiGet<any[]>('/admin/subscription-packages', {
          headers: { 'Accept-Language': lang },
        })
          .then((res) => {
            const pkg = res.find((p) => String(p.package_id) === initial.id)
            if (pkg?.benefits) {
              const langBenefits = pkg.benefits
              const primaryBenefits = initial.services || []
              setTranslations((prev) => {
                const nextLang = { ...(prev[lang] || {}) }
                primaryBenefits.forEach((primarySrv, idx) => {
                  if (langBenefits[idx]) {
                    nextLang[primarySrv] = langBenefits[idx]
                  }
                })
                return { ...prev, [lang]: nextLang }
              })
            }
          })
          .catch((err) => console.warn(`Failed to fetch ${lang} translations`, err))
      })
  }, [initial, languages, primaryLang])

  function addTier() {
    setPriceTiers((prev) => [...prev, { duration: `${prev.length + 1} ay`, price: 0, discountPrice: 0 }])
  }

  function removeTier(i: number) {
    setPriceTiers((prev) => prev.filter((_, idx) => idx !== i))
  }

  function updateTier<K extends keyof PriceTier>(i: number, key: K, value: PriceTier[K]) {
    setPriceTiers((prev) => prev.map((t, idx) => (idx === i ? { ...t, [key]: value } : t)))
  }

  async function handleAddService() {
    const s = serviceInput.trim()
    if (!s || services.length >= 20) return

    // Prevent duplicates in the UI state
    if (services.some((svc) => svc.toLowerCase() === s.toLowerCase())) {
      setServiceInput('')
      return
    }

    setServices((prev) => [...prev, s])
    if (newServiceIcon) setServiceIcons((prev) => ({ ...prev, [s]: newServiceIcon }))
    setNewServiceIcon(undefined)
    setServiceInput('')

    if (initial?.id && !initial.id.startsWith('temp') && !initial.id.startsWith('sub-')) {
      try {
        await addBenefit({ packageId: initial.id, description: s })
      } catch (err) {
        console.warn('Live service integration sync error', err)
      }
    }
  }

  async function handleRemoveService(idx: number) {
    const targetService = services[idx]
    setServices((prev) => prev.filter((_, i) => i !== idx))
    setServiceIcons(({ [targetService]: _dropped, ...rest }) => rest)
    setTranslations((prev) => {
      const next = { ...prev }
      languages
        .filter((l) => l !== primaryLang)
        .forEach((lang) => {
          if (next[lang]) delete next[lang][targetService]
        })
      return next
    })

    if (initial?.id && !initial.id.startsWith('temp') && !initial.id.startsWith('sub-')) {
      try {
        await deleteBenefit({
          packageId: initial.id,
          description: targetService,
        })
      } catch (err) {
        console.warn('Live service deletion sync error', err)
      }
    }
  }

  function handleStartEditService(idx: number) {
    setEditingServiceIdx(idx)
    const baseSrv = services[idx]
    if (activeTab === primaryLang) {
      setEditingServiceValue(baseSrv)
    } else {
      setEditingServiceValue(translations[activeTab]?.[baseSrv] || '')
    }
  }

  async function handleConfirmEditService(idx: number) {
    const trimmed = editingServiceValue.trim()
    if (!trimmed) return

    const baseSrv = services[idx]
    if (activeTab === primaryLang) {
      const oldVal = services[idx]
      setServices((prev) => {
        const copy = [...prev]
        copy[idx] = trimmed
        return copy
      })
      setServiceIcons(({ [oldVal]: moved, ...rest }) => (moved ? { ...rest, [trimmed]: moved } : rest))
      setTranslations((prev) => {
        const next = { ...prev }
        languages
          .filter((l) => l !== primaryLang)
          .forEach((lang) => {
            if (next[lang]?.[oldVal]) {
              next[lang] = { ...next[lang], [trimmed]: next[lang][oldVal] }
              delete next[lang][oldVal]
            }
          })
        return next
      })

      if (initial?.id && !initial.id.startsWith('temp') && !initial.id.startsWith('sub-')) {
        try {
          await deleteBenefit({ packageId: initial.id, description: oldVal })
          await addBenefit({ packageId: initial.id, description: trimmed })
        } catch (err) {
          console.warn('Sync benefit edit error', err)
        }
      }
    } else {
      setTranslations((prev) => ({
        ...prev,
        [activeTab]: {
          ...prev[activeTab],
          [baseSrv]: trimmed,
        },
      }))

      if (initial?.id && !initial.id.startsWith('temp') && !initial.id.startsWith('sub-')) {
        try {
          await updateTranslations([
            {
              entityType: 'PLANBENEFIT',
              entityId: `${initial.id}_${baseSrv}`,
              fieldName: 'description',
              languageCode: activeTab,
              fieldValue: trimmed,
            },
          ])
        } catch (err) {
          console.warn('Sync benefit translation edit error', err)
        }
      }
    }

    setEditingServiceIdx(null)
    setEditingServiceValue('')
  }

  function handleSave() {
    for (const tier of priceTiers) {
      const priceVal = Number(tier.price) || 0
      const discountVal = Number(tier.discountPrice) || 0
      if (discountVal > priceVal) {
        if (onError) {
          onError(t.subscriptions.priceValidationError)
        }
        return
      }
    }

    const entryLimitNum = parseInt(entryLimit) || 12
    onSave(
      {
        name,
        priceTiers,
        entryLimit: entryLimitNum,
        services,
        status,
        serviceIcons,
      },
      translations,
    )
  }

  const isPrimary = activeTab === primaryLang

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#011729]/40 font-sans backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initial ? t.subscriptions.editPackage : t.subscriptions.newPackageForm}
        className="fn-pop-in flex max-h-[100dvh] w-full max-w-[1080px] flex-col overflow-y-auto rounded-t-[6px] bg-white shadow-[0_32px_64px_-24px_rgba(2,22,42,0.45)] sm:max-h-[calc(100dvh-2rem)] sm:rounded-[6px] md:grid md:grid-cols-[300px_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: the plan as it will look, which plan it is, and whether it is on sale. */}
        <aside className="flex flex-col gap-4 border-b border-[rgb(1_23_41/0.08)] bg-[#f5f8fa] p-4 md:gap-6 md:overflow-y-auto md:border-r md:border-b-0 md:p-6">
          <div className="mx-auto w-full max-w-[260px] md:max-w-none">
            <PlanFace tier={planTier(initial?.id ?? '', name)} name={name} />
          </div>

          {!initial && (
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-2.5 text-[13px] font-medium text-[#476c8c]">{t.subscriptions.packageNameHeader}</legend>
              <div className="grid grid-cols-2 gap-2">
                {PLAN_ORDER.map((tier) => {
                  const label = tier[0].toUpperCase() + tier.slice(1)
                  const taken = existingNames.includes(label) && name !== label
                  const selected = name === label
                  return (
                    <button
                      key={tier}
                      type="button"
                      disabled={taken}
                      aria-pressed={selected}
                      onClick={() => setName(label)}
                      className={cn(
                        'flex h-11 cursor-pointer items-center gap-2.5 rounded-[4px] border bg-white px-2.5 text-[13px] font-medium text-[#14234b] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 disabled:cursor-not-allowed disabled:opacity-40',
                        selected ? 'border-[#00b4cc] shadow-[0_0_0_3px_rgb(0_180_204/0.15)]' : 'border-[rgb(1_23_41/0.1)] hover:border-[rgb(1_23_41/0.25)]',
                      )}
                    >
                      <span aria-hidden className={cn('size-6 shrink-0 rounded-[4px]', PLAN_SURFACE[tier])} />
                      {label}
                      {selected && <Check size={15} className="ml-auto text-[#00a3b8]" />}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          <label className="flex cursor-pointer items-center justify-between rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white px-4 py-3 text-[13px] font-medium text-[#14234b]">
            {status === 'active' ? t.subscriptions.active : t.subscriptions.deactive}
            <Switch checked={status === 'active'} onCheckedChange={(on) => setStatus(on ? 'active' : 'inactive')} className={SWITCH_CLASS} />
          </label>
        </aside>

        {/* Right: what the plan costs and gives. */}
        <section className="flex min-h-0 flex-col">
          <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[rgb(1_23_41/0.08)] bg-white px-4 py-3 sm:px-6 sm:py-4 md:static">
            <h2 className="mr-auto text-lg font-semibold text-[#14234b]">{initial ? t.subscriptions.editPackage : t.subscriptions.newPackageForm}</h2>
            <div role="tablist" className="flex rounded-[4px] bg-[#eef3f6] p-0.5">
              {languages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === lang}
                  onClick={() => {
                    setActiveTab(lang)
                    setEditingServiceIdx(null)
                    setEditingServiceValue('')
                  }}
                  className={cn(
                    'h-8 min-w-11 cursor-pointer rounded-[4px] px-3 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40',
                    activeTab === lang ? 'bg-white text-[#14234b] shadow-sm' : 'text-[#476c8c] hover:text-[#14234b]',
                  )}
                >
                  {lang}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.subscriptions.close}
              className="flex size-9 cursor-pointer items-center justify-center rounded-[4px] text-[#476c8c] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#eef3f6] hover:text-[#14234b]"
            >
              <X size={18} />
            </button>
          </header>

          <div className="@container flex min-h-0 flex-1 flex-col gap-8 px-4 py-5 sm:px-6 sm:py-6 md:overflow-y-auto">
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-[#14234b]">{t.subscriptions.durationAndPrices}</h3>
              <div className="hidden grid-cols-[88px_1fr_1fr_104px_32px] gap-2 px-1 text-xs text-[#94a3b8] @lg:grid">
                <span>{t.subscriptions.duration}</span>
                <span>{t.subscriptions.price}</span>
                <span>{t.subscriptions.discountPrice}</span>
                <span>{t.subscriptions.entryLimitField}</span>
              </div>
              <ul className="flex flex-col gap-2">
                {priceTiers.map((tier, i) => {
                  const price = Number(tier.price) || 0
                  const discount = Number(tier.discountPrice) || 0
                  const invalid = discount > price
                  return (
                    <li key={i} className="rounded-[6px] border border-[rgb(1_23_41/0.08)] p-3 @lg:rounded-none @lg:border-0 @lg:p-0">
                      <div className="grid grid-cols-2 gap-x-2 gap-y-2 @lg:grid-cols-[88px_1fr_1fr_104px_32px] @lg:items-center @lg:gap-y-1">
                        <Field title={t.subscriptions.duration} suffix={t.subscriptions.month}>
                          <input
                            inputMode="numeric"
                            value={parseInt(tier.duration, 10) || ''}
                            onChange={(e) => {
                              const v = e.target.value.replace(/\D/g, '')
                              updateTier(i, 'duration', v ? `${v} ay` : '')
                            }}
                            aria-label={t.subscriptions.duration}
                            placeholder="1"
                          />
                        </Field>
                        <Field title={t.subscriptions.price} suffix="₼">
                          <input
                            inputMode="decimal"
                            value={tier.price ?? ''}
                            onChange={(e) => {
                              const v = e.target.value.replace(',', '.')
                              if (PRICE_INPUT.test(v)) updateTier(i, 'price', v)
                            }}
                            aria-label={t.subscriptions.price}
                            placeholder="0"
                          />
                        </Field>
                        <Field title={t.subscriptions.discountPrice} suffix="₼" invalid={invalid}>
                          <input
                            inputMode="decimal"
                            value={tier.discountPrice ?? ''}
                            onChange={(e) => {
                              const v = e.target.value.replace(',', '.')
                              if (PRICE_INPUT.test(v)) updateTier(i, 'discountPrice', v)
                            }}
                            aria-label={t.subscriptions.discountPrice}
                            aria-invalid={invalid || undefined}
                            placeholder="0"
                          />
                        </Field>
                        <Field title={t.subscriptions.entryLimitField} suffix={t.subscriptions.entryLimit}>
                          <input
                            inputMode="numeric"
                            value={tier.entryLimit ?? 12}
                            onChange={(e) => updateTier(i, 'entryLimit', Number(e.target.value.replace(/\D/g, '')))}
                            aria-label={t.subscriptions.entryLimitField}
                            placeholder="12"
                          />
                        </Field>
                      {invalid ? (
                        <p className="col-span-2 px-1 text-xs text-[#dc2626] @lg:col-span-2 @lg:col-start-2 @lg:row-start-2">{t.subscriptions.priceValidationError}</p>
                      ) : discount > 0 && discount < price ? (
                        <p className="col-span-2 px-1 text-xs text-[#15803d] tabular-nums @lg:col-span-1 @lg:col-start-3 @lg:row-start-2">
                          {t.subscriptions.savingNote.replace('{p}', percentOff(price, discount)).replace('{v}', formatPrice(price - discount))}
                        </p>
                      ) : null}
                        <button
                          type="button"
                          onClick={() => removeTier(i)}
                          disabled={priceTiers.length === 1}
                          aria-label={t.subscriptions.delete}
                          className="flex size-8 cursor-pointer items-center justify-center col-start-2 justify-self-end @lg:col-start-5 @lg:row-start-1 rounded-[4px] text-[#94a3b8] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#dc2626]/10 hover:text-[#dc2626] disabled:pointer-events-none disabled:opacity-30"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <button
                type="button"
                onClick={addTier}
                className="flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[4px] border border-dashed border-[rgb(1_23_41/0.18)] text-[13px] font-medium text-[#476c8c] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:border-[#00b4cc] hover:text-[#00a3b8]"
              >
                <Plus size={15} /> {t.subscriptions.addPeriod}
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-[#14234b]">{t.subscriptions.servicesHeader}</h3>
                <span className="text-xs text-[#94a3b8] tabular-nums">{services.length}/20</span>
              </div>
              {!isPrimary && (
                <p className="rounded-[4px] bg-[#00b4cc]/[0.07] px-3 py-2 text-xs text-[#0b6f80]">
                  {t.subscriptions.translatingServices.replace('{lang}', activeTab)}
                </p>
              )}
              {services.length === 0 ? (
                <p className="rounded-[6px] border border-dashed border-[rgb(1_23_41/0.12)] py-8 text-center text-xs text-[#94a3b8]">
                  {t.subscriptions.noServiceAdded}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-[rgb(1_23_41/0.06)] rounded-[6px] border border-[rgb(1_23_41/0.08)]">
                  {services.map((srv, idx) => {
                    const shown = isPrimary ? srv : translations[activeTab]?.[srv] || ''
                    return (
                      <li key={`${srv}-${idx}`} className="group flex min-h-11 items-center gap-3 px-2">
                        <IconPicker
                          text={srv}
                          value={serviceIcons[srv]}
                          onChange={(key) => setServiceIcons(({ [srv]: _old, ...rest }) => (key ? { ...rest, [srv]: key } : rest))}
                        />
                        {editingServiceIdx === idx ? (
                          <>
                            <input
                              autoFocus
                              value={editingServiceValue}
                              onChange={(e) => setEditingServiceValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault()
                                  handleConfirmEditService(idx)
                                }
                                if (e.key === 'Escape') {
                                  e.stopPropagation()
                                  setEditingServiceIdx(null)
                                  setEditingServiceValue('')
                                }
                              }}
                              placeholder={srv}
                              className="h-8 min-w-0 flex-1 rounded-[4px] border border-[#00b4cc] px-2 text-[13px] text-[#14234b] outline-none"
                            />
                            <IconButton
                              label={t.subscriptions.save}
                              onClick={() => handleConfirmEditService(idx)}
                              disabled={!editingServiceValue.trim()}
                              tone="ok"
                            >
                              <Check size={15} />
                            </IconButton>
                            <IconButton
                              label={t.subscriptions.cancel}
                              onClick={() => {
                                setEditingServiceIdx(null)
                                setEditingServiceValue('')
                              }}
                            >
                              <X size={15} />
                            </IconButton>
                          </>
                        ) : (
                          <>
                            <span className={cn('min-w-0 flex-1 truncate text-[13px]', shown ? 'text-[#14234b]' : 'text-[#94a3b8] italic')}>
                              {shown || srv}
                            </span>
                            <span className="flex gap-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                              <IconButton label={t.subscriptions.change} onClick={() => handleStartEditService(idx)}>
                                <Pencil size={14} />
                              </IconButton>
                              {isPrimary && (
                                <IconButton label={t.subscriptions.delete} onClick={() => handleRemoveService(idx)} tone="danger">
                                  <Trash2 size={14} />
                                </IconButton>
                              )}
                            </span>
                          </>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
              {isPrimary && (
                <div className="flex gap-2">
                  <IconPicker text={serviceInput} value={newServiceIcon} onChange={setNewServiceIcon} large />
                  <input
                    value={serviceInput}
                    onChange={(e) => setServiceInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddService())}
                    placeholder={t.subscriptions.serviceName}
                    disabled={services.length >= 20}
                    className="h-10 min-w-0 flex-1 rounded-[4px] border border-[rgb(1_23_41/0.12)] px-3 text-[13px] text-[#14234b] outline-none transition-[border-color,box-shadow] focus:border-[#00b4cc] focus:shadow-[0_0_0_3px_rgb(0_180_204/0.15)]"
                  />
                  <button
                    type="button"
                    onClick={handleAddService}
                    disabled={!serviceInput.trim() || services.length >= 20}
                    className="flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#14234b] px-4 text-[13px] font-medium text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#22356a] active:bg-[#0b1a3a] disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Plus size={15} /> {t.common.add}
                  </button>
                </div>
              )}
            </div>
          </div>

          <footer className="sticky bottom-0 z-10 flex shrink-0 justify-end gap-2 border-t border-[rgb(1_23_41/0.08)] bg-white px-4 py-3 sm:px-6 sm:py-4 md:static">
            <button
              type="button"
              onClick={onClose}
              className="h-10 cursor-pointer rounded-[4px] px-5 text-sm font-medium text-[#476c8c] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#eef3f6] hover:text-[#14234b]"
            >
              {t.subscriptions.cancel}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="h-10 cursor-pointer rounded-[4px] bg-[#00b4cc] px-6 text-sm font-semibold text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#0098ad] active:bg-[#008799]"
            >
              {t.subscriptions.save}
            </button>
          </footer>
        </section>
      </div>
    </div>
  )
}

/** Picks a service's icon; "auto" leaves it to the words of the service. */
function IconPicker({ text, value, onChange, large }: { text: string; value?: string; onChange: (key?: string) => void; large?: boolean }) {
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
      const body = new FormData()
      body.append('file', file)
      const { url } = await apiRequest<{ url: string }>('/admin/media/service-icons', { method: 'POST', body })
      if (!isUploadedIcon(url)) throw new Error(t.subscriptions.iconUploadFailed)
      pick(url)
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
          {isUploadedIcon(value) && (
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
const ICON_TYPES = ['image/png', 'image/webp']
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

/** A form input with its unit inside the box (₼, ay, giriş). */
function Field({ title, suffix, invalid, children }: { title: string; suffix: string; invalid?: boolean; children: React.ReactElement }) {
  return (
    <label className="flex flex-col gap-1">
      {/* The column headings show only when the row fits on one line. */}
      <span className="px-1 text-xs text-[#94a3b8] @lg:hidden">{title}</span>
      <span
        className={cn(
          'flex h-10 items-center gap-1.5 rounded-[4px] border bg-white px-3 transition-[border-color,box-shadow] focus-within:border-[#00b4cc] focus-within:shadow-[0_0_0_3px_rgb(0_180_204/0.15)] [&>input]:w-full [&>input]:min-w-0 [&>input]:bg-transparent [&>input]:text-sm [&>input]:text-[#14234b] [&>input]:tabular-nums [&>input]:outline-none',
          invalid ? 'border-[#dc2626]' : 'border-[rgb(1_23_41/0.12)]',
        )}
      >
        {children}
        <span className="shrink-0 text-xs text-[#94a3b8]">{suffix}</span>
      </span>
    </label>
  )
}

function IconButton({
  label,
  onClick,
  disabled,
  tone,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  tone?: 'ok' | 'danger'
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[4px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 disabled:pointer-events-none disabled:opacity-30',
        tone === 'danger'
          ? 'text-[#dc2626] hover:bg-[#dc2626]/10'
          : tone === 'ok'
            ? 'text-[#15803d] hover:bg-[#15803d]/10'
            : 'text-[#476c8c] hover:bg-[#eef3f6]',
      )}
    >
      {children}
    </button>
  )
}

const SWITCH_CLASS =
  'h-6 w-10 cursor-pointer rounded-[6px] border-0 [&>span]:rounded-[4px] data-[state=checked]:bg-[#00b4cc] data-[state=unchecked]:bg-slate-300 [&>span]:size-5 [&>span]:bg-white [&>span]:shadow [&>span]:data-[state=checked]:translate-x-[18px] [&>span]:data-[state=unchecked]:translate-x-0.5'

// ── Status switch ─────────────────────────────────────────────────────────────
function StatusSwitch({ pkg, onToggle, busy = false, withLabel = false }: { pkg: SubPackage; onToggle: (p: SubPackage) => void; busy?: boolean; withLabel?: boolean }) {
  const t = useT()
  const active = pkg.status === 'active'
  const label = active ? t.subscriptions.active : t.subscriptions.deactive
  return (
    <label className={cn('inline-flex items-center gap-2 text-[13px] font-medium text-[#476c8c]', busy ? 'cursor-wait' : 'cursor-pointer')}>
      <Switch
        checked={active}
        disabled={busy}
        aria-busy={busy || undefined}
        onCheckedChange={() => onToggle(pkg)}
        aria-label={`${t.subscriptions.statusChangeTitle}: ${pkg.name}`}
        className={cn(SWITCH_CLASS, 'disabled:cursor-wait disabled:opacity-60')}
      />
      {busy && <Loader2 aria-hidden size={14} className="animate-spin text-[#94a3b8]" />}
      {withLabel ? label : <span className="sr-only">{label}</span>}
    </label>
  )
}

// ── Package Card ───────────────────────────────────────────────────────────────
/** Enough to compare plans at a glance; the rest opens on request. */
const SHOWN_SERVICES = 6

const months = (duration: string) => parseInt(duration, 10) || 0

/** Whole manats stay whole ("85"); anything with qəpik shows both digits ("0.01", "49.90"). */
const formatPrice = (value: number) => {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2)
}

/** How much cheaper the discount is, as a whole percent; a sliver under 1% still shows as "<1". */
const percentOff = (price: number, discount: number) => {
  const p = Math.round(((price - discount) / price) * 100)
  return p < 1 ? '<1' : String(p)
}

/** Digits with an optional dot and up to two decimals, while typing. */
const PRICE_INPUT = /^\d*\.?\d{0,2}$/

function PackageCard({
  pkg,
  onEdit,
  onDelete,
  onToggleStatus,
  statusBusy,
}: {
  pkg: SubPackage
  onEdit: (p: SubPackage) => void
  onDelete: (id: string) => void
  onToggleStatus: (p: SubPackage) => void
  statusBusy: boolean
}) {
  const t = useT()
  const [expanded, setExpanded] = useState(false)
  const active = pkg.status === 'active'
  const tiers = [...pkg.priceTiers].sort((a, b) => months(a.duration) - months(b.duration))
  const features = planFeatures(pkg.services, pkg.serviceIcons)
  const hidden = features.length - SHOWN_SERVICES

  return (
    <article
      className={cn(
        'flex h-full flex-col rounded-[6px] border border-[rgb(1_23_41/0.08)] bg-white p-3 transition-shadow hover:shadow-[0_16px_32px_-20px_rgba(2,22,42,0.35)]',
        !active && 'opacity-80',
      )}
    >
      <PlanFace tier={planTier(pkg.id, pkg.name)} name={pkg.name} />

      <div className="flex flex-1 flex-col px-2">
        {/* Price per period: the discounted total, the original struck through, and the visits it gives. */}
        <ul className="divide-y divide-[rgb(1_23_41/0.06)] border-b border-[rgb(1_23_41/0.08)] py-2">
          {tiers.map((tier, i) => {
            const price = Number(tier.price)
            const discount = Number(tier.discountPrice)
            const onSale = discount > 0 && discount !== price
            return (
              <li key={i} className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 py-2.5">
                <span className="text-sm text-[#476c8c]">{formatDuration(tier.duration || t.subscriptions.duration, t)}</span>
                <span className="text-right whitespace-nowrap text-[#14234b] tabular-nums">
                  {onSale && <del className="mr-1.5 text-xs text-[#94a3b8]">{formatPrice(price)} ₼</del>}
                  <span className="text-lg font-semibold">{formatPrice(onSale ? discount : price)} ₼</span>
                </span>
                <span className="text-xs text-[#94a3b8]">
                  {tier.entryLimit ?? pkg.entryLimit} {t.subscriptions.entryLimit}
                </span>
                {onSale && (
                  <span className="justify-self-end rounded-[4px] bg-[#16a34a]/10 px-1.5 py-0.5 text-[11px] font-medium text-[#15803d] tabular-nums">
                    −{percentOff(price, discount)}%
                  </span>
                )}
              </li>
            )
          })}
        </ul>

        <div className="flex flex-1 flex-col items-start gap-2.5 py-4">
          {features.length > 0 ? (
            <ul className="flex flex-col gap-2.5">
              {(expanded ? features : features.slice(0, SHOWN_SERVICES)).map(({ text, picked }) => (
                <li key={text} className="flex items-start gap-2.5 text-[13px] leading-5 text-[#14234b]">
                  <ServiceIcon text={text} picked={picked} />
                  {text}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-xs text-[#94a3b8] italic">{t.subscriptions.noServiceDefined}</span>
          )}
          {hidden > 0 && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              className="cursor-pointer pl-7 text-[13px] font-medium text-[#476c8c] underline decoration-current/30 underline-offset-4 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:text-[#14234b] hover:decoration-current"
            >
              {expanded ? t.subscriptions.lessServices : t.subscriptions.moreServices.replace('{n}', String(hidden))}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t border-[rgb(1_23_41/0.08)] px-2 pt-3">
        <div className="mr-auto">
          <StatusSwitch pkg={pkg} onToggle={onToggleStatus} busy={statusBusy} withLabel />
        </div>
        <button
          type="button"
          onClick={() => onEdit(pkg)}
          className="flex h-9 cursor-pointer items-center gap-1.5 rounded-[4px] px-3 text-[13px] font-medium text-[#14234b] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#00b4cc]/10"
        >
          <Pencil size={14} className="text-[#00a3b8]" /> {t.subscriptions.change}
        </button>
        <button
          type="button"
          onClick={() => onDelete(pkg.id)}
          aria-label={t.subscriptions.delete}
          title={t.subscriptions.delete}
          className="flex size-9 cursor-pointer items-center justify-center rounded-[4px] text-[#94a3b8] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#dc2626]/10 hover:text-[#dc2626]"
        >
          <Trash2 size={15} />
        </button>
      </div>
    </article>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────
export function SubscriptionList() {
  const t = useT()
  const { languages } = useLanguages()
  const primaryLang = languages.includes('AZ') ? 'AZ' : (languages[0] ?? 'AZ')
  const {
    packages: backendPackages,
    isLoading,
    createPackage,
    updatePackage,
    deletePackage,
    updatePackageStatus,
    updateTranslations,
    refetch,
  } = useSubscriptions()
  const [localPackages, setLocalPackages] = useState<SubPackage[]>([])
  // Status the admin just chose, shown at once while the server saves it.
  const [pendingStatus, setPendingStatus] = useState<Record<string, SubStatus>>({})
  /** Plans whose status request is in flight: their switch is locked until the server answers. */
  const [statusBusy, setStatusBusy] = useState<Record<string, true>>({})
  const [modalPkg, setModalPkg] = useState<SubPackage | 'new' | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean
    message: string
    type: 'success' | 'error'
  }>({
    isOpen: false,
    message: '',
    type: 'success',
  })

  async function handleToggleStatus(pkg: SubPackage) {
    if (statusBusy[pkg.id]) return
    const newStatus = pkg.status === 'active' ? 'inactive' : 'active'
    // The switch only flips once the server has saved it; until then it is locked, so fast clicks cannot race.
    setStatusBusy((prev) => ({ ...prev, [pkg.id]: true }))
    try {
      await updatePackageStatus({ id: pkg.id, isActive: newStatus === 'active' })
      setPendingStatus((prev) => ({ ...prev, [pkg.id]: newStatus }))
      toast.success(t.subscriptions.statusUpdated)
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || err?.message || t.subscriptions.statusUpdateFailed)
    } finally {
      setStatusBusy(({ [pkg.id]: _done, ...rest }) => rest)
    }
  }

  // Plan order everywhere: Bronze, Silver, Gold, Platinum, then any other package by name.
  const currentPackages = useMemo(() => {
    const rank = (p: SubPackage) => {
      const tier = planTier(p.id, p.name)
      return tier ? PLAN_ORDER.indexOf(tier) : PLAN_ORDER.length
    }
    return (backendPackages || [])
      .map((p) => (pendingStatus[p.id] ? { ...p, status: pendingStatus[p.id] } : p))
      .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'az'))
  }, [backendPackages, pendingStatus])
  const paginated = currentPackages.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  async function handleSave(data: Omit<SubPackage, 'id'>, translations?: Record<string, Record<string, string>>) {
    if (modalPkg && modalPkg !== 'new') {
      const targetId = (modalPkg as SubPackage).id
      setLocalPackages((prev) => prev.map((p) => (p.id === targetId ? { ...(modalPkg as SubPackage), ...data } : p)))
      setModalPkg(null)

      if (!targetId.startsWith('temp') && !targetId.startsWith('sub-')) {
        try {
          await updatePackage({
            id: targetId,
            name: data.name,
            status: data.status,
            entryLimit: data.entryLimit,
            services: data.services,
            serviceIcons: data.serviceIcons,
            priceTiers: data.priceTiers,
          })

          if (translations) {
            const translationPayload = buildBenefitTranslationPayload(targetId, data.services, translations, languages, primaryLang)
            if (translationPayload.length > 0) {
              await updateTranslations(translationPayload)
            }
          }

          setModalConfig({
            isOpen: true,
            message: t.subscriptions.packageUpdated,
            type: 'success',
          })
        } catch (err: any) {
          console.warn('Backend subscription update sync error', err)
          const msg = err?.response?.data?.error?.message || err?.message || t.subscriptions.saveFailed
          setModalConfig({ isOpen: true, message: msg, type: 'error' })
        }
      } else {
        setModalConfig({
          isOpen: true,
          message: t.subscriptions.packageUpdated,
          type: 'success',
        })
      }
    } else {
      setModalPkg(null)

      try {
        await createPackage({
          name: data.name,
          status: data.status,
          entryLimit: data.entryLimit,
          services: data.services,
          serviceIcons: data.serviceIcons,
          priceTiers: data.priceTiers,
        })

        if (translations) {
          const updated = await refetch()
          const createdPkg = updated.data?.find((p) => p.name === data.name)
          if (createdPkg && !createdPkg.id.startsWith('temp') && !createdPkg.id.startsWith('sub-')) {
            const packageId = createdPkg.id
            const translationPayload = buildBenefitTranslationPayload(packageId, data.services, translations, languages, primaryLang)
            if (translationPayload.length > 0) {
              await updateTranslations(translationPayload)
            }
          }
        }

        setModalConfig({
          isOpen: true,
          message: t.subscriptions.packageCreated,
          type: 'success',
        })
      } catch (err: any) {
        console.warn('Backend subscription creation sync error', err)
        const msg = err?.response?.data?.error?.message || err?.message || t.subscriptions.packageCreateFailed
        setModalConfig({ isOpen: true, message: msg, type: 'error' })
      }
    }
  }

  async function confirmDelete() {
    if (!deletingId) return
    const targetId = deletingId
    const originalPackages = [...localPackages]
    setLocalPackages((prev) => prev.filter((p) => p.id !== targetId))
    setDeletingId(null)

    if (!targetId.startsWith('temp') && !targetId.startsWith('sub-')) {
      try {
        await deletePackage(targetId)
        setModalConfig({
          isOpen: true,
          message: t.subscriptions.packageDeleted,
          type: 'success',
        })
      } catch (err: any) {
        console.warn('Backend subscription deletion sync error', err)
        setLocalPackages(originalPackages) // Revert optimistic update
        const msg = err?.response?.data?.error?.message || err?.message || t.subscriptions.packageDeleteFailed
        setModalConfig({ isOpen: true, message: msg, type: 'error' })
      }
    } else {
      setModalConfig({
        isOpen: true,
        message: t.subscriptions.packageDeleted,
        type: 'success',
      })
    }
  }

  return (
    <div className="flex flex-col gap-5 font-sans">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-foreground">{t.subscriptions.title}</h1>
          {isLoading && <span className="text-xs text-[#00b4cc] font-medium animate-pulse">{t.subscriptions.loading}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              if (currentPackages.length >= 4) {
                setModalConfig({
                  isOpen: true,
                  message: t.subscriptions.allPackagesCreated,
                  type: 'error',
                })
                return
              }
              setModalPkg('new')
            }}
            className="flex h-10 cursor-pointer items-center gap-1.5 rounded-[4px] bg-[#00b4cc] px-4 text-sm font-semibold text-white transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40 hover:bg-[#0098ad] active:bg-[#008799]"
          >
            <Plus size={15} /> {t.subscriptions.addPackage}
          </button>
        </div>
      </div>

      {currentPackages.length === 0 ? (
        <div className="flex items-center justify-center py-24 text-sm text-muted-foreground italic">{t.subscriptions.noPackages}</div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {paginated.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} onEdit={(p) => setModalPkg(p)} onDelete={(id) => setDeletingId(id)} onToggleStatus={handleToggleStatus} statusBusy={!!statusBusy[pkg.id]} />
          ))}
        </div>
      )}

      <TablePagination total={currentPackages.length} page={page} perPage={PAGE_SIZE} onChange={setPage} />

      {modalPkg !== null && (
        <PackageFormModal
          initial={modalPkg !== 'new' ? (modalPkg as SubPackage) : undefined}
          existingNames={currentPackages.map((p) => p.name)}
          onSave={handleSave}
          onClose={() => setModalPkg(null)}
          onError={(msg) => setModalConfig({ isOpen: true, message: msg, type: 'error' })}
        />
      )}

      {deletingId && (
        <ConfirmDeleteModal
          name={currentPackages.find((p) => p.id === deletingId)?.name ?? t.subscriptions.packagePlaceholder}
          onConfirm={confirmDelete}
          onCancel={() => setDeletingId(null)}
        />
      )}

      <SuccessAnimationModal
        isOpen={modalConfig.isOpen}
        onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        message={modalConfig.message}
        type={modalConfig.type}
      />
    </div>
  )
}
