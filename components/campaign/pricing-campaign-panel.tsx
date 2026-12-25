'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { useT } from '@/lib/i18n'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { apiPost } from '@/lib/api/client'
import {
  type AdminPricingCampaignLandingLocale,
  type AdminPricingCampaignRequest,
  type AdminPricingCampaignResponse,
  type PricingDiscount,
  usePricingCampaignLanding,
  usePricingCampaignMutations,
  usePricingCampaigns,
} from '@/lib/query/use-pricing-campaigns'
import { CoinSaveBar, CoinSection, CoinTabLoader } from './campaign-coin-ui'
import { cn } from '@/lib/utils'

const TIER_MONTHS = [3, 6, 12] as const
const LANDING_LOCALES = ['az', 'en', 'ru'] as const
const PRICE_DERIVED_CODE = 'yeni_il_2027'

type CampaignDraft = Omit<AdminPricingCampaignRequest, 'maxPercent' | 'discounts'> & {
  maxPercent: number
  discounts: PricingDiscount[]
}

function isPriceDerivedCampaign(code: string): boolean {
  return code.trim().toLowerCase() === PRICE_DERIVED_CODE
}

function toCampaignPayload(draft: CampaignDraft): AdminPricingCampaignRequest {
  const payload: AdminPricingCampaignRequest = { ...draft }
  if (isPriceDerivedCampaign(draft.code)) {
    // Backend derives tiers/maxPercent from plan options for this campaign.
    delete payload.maxPercent
    delete payload.discounts
  }
  return payload
}

function emptyLocalized() {
  return { az: '', ru: '', en: '' }
}

function emptyRequest(): CampaignDraft {
  const now = new Date()
  const end = new Date(now)
  end.setDate(end.getDate() + 7)
  return {
    code: 'hemreyilik_2026',
    type: 'BLACK_FRIDAY',
    startsAt: now.toISOString(),
    endsAt: end.toISOString(),
    maxPercent: 30,
    discounts: TIER_MONTHS.map((months) => ({
      months,
      percent: months === 3 ? 20 : months === 6 ? 25 : 30,
    })),
    name: emptyLocalized(),
    bannerTitle: emptyLocalized(),
    bannerImageUrl: '',
    bannerImageUrlDark: '',
    storyImageUrl: '',
    pushTitle: emptyLocalized(),
    pushBody: emptyLocalized(),
    pushLast12hTitle: emptyLocalized(),
    pushLast12hBody: emptyLocalized(),
  }
}

function emptyLandingLocales(): AdminPricingCampaignLandingLocale[] {
  return LANDING_LOCALES.map((locale) => ({
    locale,
    title: '',
    headline: '',
    subtitle: '',
    optionLabelTemplate: '{months} / {percent}%',
    ctaTitle: '',
    terms: [''],
  }))
}

function toDatetimeLocal(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromDatetimeLocal(value: string): string {
  return new Date(value).toISOString()
}

function responseToRequest(c: AdminPricingCampaignResponse): CampaignDraft {
  return {
    code: c.code,
    type: c.type,
    startsAt: c.startsAt,
    endsAt: c.endsAt,
    maxPercent: c.maxPercent,
    discounts: normalizeDiscounts(c.discounts),
    name: { ...emptyLocalized(), ...(c.name ?? {}) },
    bannerTitle: { ...emptyLocalized(), ...(c.bannerTitle ?? {}) },
    bannerImageUrl: c.bannerImageUrl ?? '',
    bannerImageUrlDark: c.bannerImageUrlDark ?? '',
    storyImageUrl: c.storyImageUrl ?? '',
    pushTitle: { ...emptyLocalized(), ...(c.pushTitle ?? {}) },
    pushBody: { ...emptyLocalized(), ...(c.pushBody ?? {}) },
    pushLast12hTitle: { ...emptyLocalized(), ...(c.pushLast12hTitle ?? {}) },
    pushLast12hBody: { ...emptyLocalized(), ...(c.pushLast12hBody ?? {}) },
  }
}

function normalizeDiscounts(
  discounts: AdminPricingCampaignResponse['discounts'],
): PricingDiscount[] {
  const byMonth = new Map(
    discounts.map((d) => [d.months, typeof d.percent === 'number' ? d.percent : Number(d.percent)]),
  )
  return TIER_MONTHS.map((months) => ({
    months,
    percent: byMonth.get(months) ?? 0,
  }))
}

type LocalizedKey = keyof AdminPricingCampaignRequest['pushTitle']

function LocalizedFields({
  title,
  value,
  onChange,
  fieldPrefix,
  multiline,
}: {
  title: string
  value: AdminPricingCampaignRequest['pushTitle']
  onChange: (next: AdminPricingCampaignRequest['pushTitle']) => void
  fieldPrefix: string
  multiline?: boolean
}) {
  const locales: { key: LocalizedKey; label: string }[] = [
    { key: 'az', label: 'AZ' },
    { key: 'ru', label: 'RU' },
    { key: 'en', label: 'EN' },
  ]
  return (
    <div className="space-y-3">
      <p className="text-[13px] font-semibold text-[#101828]">{title}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {locales.map(({ key, label }) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`${fieldPrefix}-${key}`} className="text-[12px] text-[#667085]">
              {label}
            </Label>
            {multiline ? (
              <textarea
                id={`${fieldPrefix}-${key}`}
                value={value[key] ?? ''}
                onChange={(e) => onChange({ ...value, [key]: e.target.value })}
                rows={3}
                className="w-full rounded-xl border border-[#ececed] bg-[#fafafa] px-3 py-2 text-[13px]"
              />
            ) : (
              <Input
                id={`${fieldPrefix}-${key}`}
                value={value[key] ?? ''}
                onChange={(e) => onChange({ ...value, [key]: e.target.value })}
                className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function ImageUrlField({
  label,
  uploadLabel,
  value,
  onChange,
  uploading,
  onUpload,
}: {
  label: string
  uploadLabel: string
  value: string
  onChange: (next: string) => void
  uploading: boolean
  onUpload: (file?: File) => void
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-[13px] font-medium text-[#344054]">{label}</Label>
      <Input
        type="url"
        value={value}
        placeholder="https://â€¦"
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
      />
      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#00A6BC]">
        <ImagePlus size={16} />
        {uploading ? 'â€¦' : uploadLabel}
        <input
          type="file"
          className="sr-only"
          accept="image/png,image/jpeg,image/webp"
          disabled={uploading}
          onChange={(e) => {
            onUpload(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </label>
      {value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="mt-2 max-h-28 rounded-lg border border-[#ececed] object-contain" />
      ) : null}
    </div>
  )
}

export function PricingCampaignPanel({
  onNotify,
}: {
  onNotify: (message: string, type: 'success' | 'error') => void
}) {
  const t = useT()
  const p = t.campaign.pricingCampaign
  const { data: campaigns, isLoading, refetch } = usePricingCampaigns()
  const {
    createCampaign,
    updateCampaign,
    activateCampaign,
    disableCampaign,
    saveLanding,
    isCreating,
    isUpdating,
    isActivating,
    isDisabling,
    isSavingLanding,
  } = usePricingCampaignMutations()

  const [selectedId, setSelectedId] = useState<string | 'new'>('new')
  const [draft, setDraft] = useState<CampaignDraft>(emptyRequest)
  const [landingDraft, setLandingDraft] = useState<AdminPricingCampaignLandingLocale[]>(emptyLandingLocales)
  const [landingLocale, setLandingLocale] = useState<(typeof LANDING_LOCALES)[number]>('az')
  const [statusDisplay, setStatusDisplay] = useState<string | null>(null)
  const [uploadingKey, setUploadingKey] = useState<string | null>(null)

  const landingQuery = usePricingCampaignLanding(selectedId === 'new' ? null : selectedId)

  const selectedCampaign = useMemo(
    () => campaigns?.find((c) => c.id === selectedId),
    [campaigns, selectedId],
  )

  const loadDraft = useCallback((c: AdminPricingCampaignResponse | undefined) => {
    if (!c) {
      setDraft(emptyRequest())
      setStatusDisplay(null)
      return
    }
    setDraft(responseToRequest(c))
    setStatusDisplay(c.status)
  }, [])

  useEffect(() => {
    if (selectedId === 'new') {
      loadDraft(undefined)
      setLandingDraft(emptyLandingLocales())
      return
    }
    loadDraft(selectedCampaign)
  }, [selectedId, selectedCampaign, loadDraft])

  useEffect(() => {
    if (!landingQuery.data) return
    const byLocale = new Map(landingQuery.data.locales.map((row) => [row.locale, row]))
    setLandingDraft(
      LANDING_LOCALES.map((locale) => {
        const row = byLocale.get(locale)
        return (
          row ?? {
            locale,
            title: '',
            headline: '',
            subtitle: '',
            optionLabelTemplate: '{months} / {percent}%',
            ctaTitle: '',
            terms: [''],
          }
        )
      }),
    )
  }, [landingQuery.data])

  useEffect(() => {
    if (!campaigns?.length) return
    if (selectedId === 'new') return
    if (!selectedCampaign) setSelectedId(campaigns[0].id)
  }, [campaigns, selectedId, selectedCampaign])

  async function uploadImage(
    key: 'bannerImageUrl' | 'bannerImageUrlDark' | 'storyImageUrl',
    file?: File,
  ) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
      onNotify(p.invalidImage, 'error')
      return
    }
    setUploadingKey(key)
    const body = new FormData()
    body.append('file', file)
    try {
      // Reuse plan-campaign image storage so ops get a stable CDN/API URL without a new upload service.
      const result = await apiPost<{ url: string }>('/api/v2/admin/plan-campaigns/images', body)
      setDraft((prev) => ({ ...prev, [key]: result.url }))
    } catch {
      onNotify(p.uploadFailed, 'error')
    } finally {
      setUploadingKey(null)
    }
  }

  async function handleSave() {
    try {
      const payload = toCampaignPayload(draft)
      if (selectedId === 'new') {
        const created = await createCampaign(payload)
        setSelectedId(created.id)
        loadDraft(created)
        onNotify(p.created, 'success')
      } else {
        const updated = await updateCampaign({ id: selectedId, payload })
        loadDraft(updated)
        onNotify(p.saved, 'success')
      }
    } catch {
      onNotify(p.saveFailed, 'error')
    }
  }

  async function handleSaveLanding() {
    if (selectedId === 'new') {
      onNotify(p.saveCampaignFirst, 'error')
      return
    }
    try {
      await saveLanding({ id: selectedId, locales: landingDraft })
      onNotify(p.landingSaved, 'success')
    } catch {
      onNotify(p.saveFailed, 'error')
    }
  }

  async function handleActivate() {
    if (selectedId === 'new') return
    try {
      const updated = await activateCampaign(selectedId)
      loadDraft(updated)
      onNotify(p.activated, 'success')
    } catch {
      onNotify(p.actionFailed, 'error')
    }
  }

  async function handleDisable() {
    if (selectedId === 'new') return
    try {
      const updated = await disableCampaign(selectedId)
      loadDraft(updated)
      onNotify(p.disabled, 'success')
    } catch {
      onNotify(p.actionFailed, 'error')
    }
  }

  if (isLoading) return <CoinTabLoader />

  const isBusy = isCreating || isUpdating
  const priceDerived = isPriceDerivedCampaign(draft.code)
  const statusUpper = statusDisplay?.toUpperCase()
  const activeLanding = landingDraft.find((row) => row.locale === landingLocale) ?? landingDraft[0]

  function updateActiveLanding(patch: Partial<AdminPricingCampaignLandingLocale>) {
    setLandingDraft((rows) =>
      rows.map((row) => (row.locale === landingLocale ? { ...row, ...patch } : row)),
    )
  }

  return (
    <div className="flex w-full max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[200px] flex-1 space-y-1.5">
          <Label className="text-[13px] font-medium text-[#344054]">{p.selectCampaign}</Label>
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value as string | 'new')}
            className="h-10 w-full rounded-xl border border-[#ececed] bg-white px-3 text-[13px] text-[#101828]"
          >
            <option value="new">{p.newCampaign}</option>
            {(campaigns ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} ({c.status})
              </option>
            ))}
          </select>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl border-[#ececed] text-[13px]"
          onClick={() => void refetch()}
        >
          {p.refresh}
        </Button>
      </div>

      {statusDisplay ? (
        <div className="flex flex-wrap gap-2">
          <span
            className={cn(
              'rounded-lg px-3 py-1.5 text-[12px] font-semibold',
              statusUpper === 'ACTIVE'
                ? 'bg-[#ecfdf3] text-[#027a48]'
                : statusUpper === 'DISABLED'
                  ? 'bg-[#fef3f2] text-[#b42318]'
                  : 'bg-[#f4f4f5] text-[#344054]',
            )}
          >
            {p.status}: {statusDisplay}
          </span>
        </div>
      ) : null}

      <CoinSection title={p.coreSection}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-[13px] font-medium text-[#344054]">{p.code}</Label>
            <Input
              value={draft.code}
              onChange={(e) => setDraft({ ...draft, code: e.target.value })}
              className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[13px] font-medium text-[#344054]">{p.type}</Label>
            <Input
              value={draft.type ?? ''}
              onChange={(e) => setDraft({ ...draft, type: e.target.value })}
              placeholder="BLACK_FRIDAY"
              className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[13px] font-medium text-[#344054]">{p.startsAt}</Label>
            <Input
              type="datetime-local"
              value={toDatetimeLocal(draft.startsAt)}
              onChange={(e) => setDraft({ ...draft, startsAt: fromDatetimeLocal(e.target.value) })}
              className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[13px] font-medium text-[#344054]">{p.endsAt}</Label>
            <Input
              type="datetime-local"
              value={toDatetimeLocal(draft.endsAt)}
              onChange={(e) => setDraft({ ...draft, endsAt: fromDatetimeLocal(e.target.value) })}
              className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
            />
          </div>
          {!priceDerived ? (
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#344054]">{p.maxPercent}</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={draft.maxPercent}
                onChange={(e) => setDraft({ ...draft, maxPercent: Number(e.target.value) })}
                className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
              />
            </div>
          ) : null}
          {priceDerived ? (
            <p className="sm:col-span-2 rounded-xl border border-[#b2ddff] bg-[#eff8ff] px-3 py-2 text-[12px] text-[#175cd3]">
              {p.priceDerivedHint}
            </p>
          ) : null}
        </div>
      </CoinSection>

      {!priceDerived ? (
        <CoinSection title={p.discountsSection}>
          <div className="grid gap-4 sm:grid-cols-3">
            {draft.discounts.map((tier, index) => (
              <div key={tier.months} className="space-y-1.5">
                <Label className="text-[13px] font-medium text-[#344054]">
                  {p.monthsTier.replace('{months}', String(tier.months))}
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={draft.maxPercent}
                  step="0.01"
                  value={tier.percent}
                  onChange={(e) => {
                    const discounts = [...draft.discounts]
                    discounts[index] = { ...tier, percent: Number(e.target.value) }
                    setDraft({ ...draft, discounts })
                  }}
                  className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
                />
              </div>
            ))}
          </div>
        </CoinSection>
      ) : null}

      <CoinSection title={p.bannerSection}>
        <div className="flex flex-col gap-6">
          <LocalizedFields
            title={p.campaignName}
            value={draft.name}
            onChange={(name) => setDraft({ ...draft, name })}
            fieldPrefix="name"
          />
          <LocalizedFields
            title={p.bannerTitle}
            value={draft.bannerTitle}
            onChange={(bannerTitle) => setDraft({ ...draft, bannerTitle })}
            fieldPrefix="banner-title"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUrlField
              label={p.bannerImage}
              uploadLabel={p.uploadImage}
              value={draft.bannerImageUrl}
              onChange={(bannerImageUrl) => setDraft({ ...draft, bannerImageUrl })}
              uploading={uploadingKey === 'bannerImageUrl'}
              onUpload={(file) => void uploadImage('bannerImageUrl', file)}
            />
            <ImageUrlField
              label={p.bannerImageDark}
              uploadLabel={p.uploadImage}
              value={draft.bannerImageUrlDark}
              onChange={(bannerImageUrlDark) => setDraft({ ...draft, bannerImageUrlDark })}
              uploading={uploadingKey === 'bannerImageUrlDark'}
              onUpload={(file) => void uploadImage('bannerImageUrlDark', file)}
            />
            <ImageUrlField
              label={p.storyImage}
              uploadLabel={p.uploadImage}
              value={draft.storyImageUrl}
              onChange={(storyImageUrl) => setDraft({ ...draft, storyImageUrl })}
              uploading={uploadingKey === 'storyImageUrl'}
              onUpload={(file) => void uploadImage('storyImageUrl', file)}
            />
          </div>
          <p className="text-[12px] text-[#667085]">{p.bannerHint}</p>
        </div>
      </CoinSection>

      <CoinSection title={p.pushSection}>
        <div className="flex flex-col gap-6">
          <LocalizedFields
            title={p.pushTitle}
            value={draft.pushTitle}
            onChange={(pushTitle) => setDraft({ ...draft, pushTitle })}
            fieldPrefix="push-title"
          />
          <LocalizedFields
            title={p.pushBody}
            value={draft.pushBody}
            onChange={(pushBody) => setDraft({ ...draft, pushBody })}
            fieldPrefix="push-body"
            multiline
          />
          <LocalizedFields
            title={p.pushLast12hTitle}
            value={draft.pushLast12hTitle}
            onChange={(pushLast12hTitle) => setDraft({ ...draft, pushLast12hTitle })}
            fieldPrefix="push-last-title"
          />
          <LocalizedFields
            title={p.pushLast12hBody}
            value={draft.pushLast12hBody}
            onChange={(pushLast12hBody) => setDraft({ ...draft, pushLast12hBody })}
            fieldPrefix="push-last-body"
            multiline
          />
        </div>
      </CoinSection>

      <CoinSection title={p.landingSection}>
        <div className="mb-4 flex flex-wrap gap-2">
          {LANDING_LOCALES.map((locale) => (
            <Button
              key={locale}
              type="button"
              variant={landingLocale === locale ? 'default' : 'outline'}
              className={cn(
                'h-9 rounded-xl px-3 text-[12px]',
                landingLocale === locale ? 'bg-[#00B4CC] hover:bg-[#00B4CC]/90' : 'border-[#ececed]',
              )}
              onClick={() => setLandingLocale(locale)}
            >
              {locale.toUpperCase()}
            </Button>
          ))}
        </div>
        {activeLanding ? (
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#344054]">{p.landingTitle}</Label>
              <Input
                value={activeLanding.title}
                onChange={(e) => updateActiveLanding({ title: e.target.value })}
                className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#344054]">{p.landingHeadline}</Label>
              <Input
                value={activeLanding.headline}
                onChange={(e) => updateActiveLanding({ headline: e.target.value })}
                className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#344054]">{p.landingSubtitle}</Label>
              <textarea
                value={activeLanding.subtitle}
                onChange={(e) => updateActiveLanding({ subtitle: e.target.value })}
                rows={3}
                className="w-full rounded-xl border border-[#ececed] bg-[#fafafa] px-3 py-2 text-[13px]"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-[13px] font-medium text-[#344054]">{p.landingOptionLabel}</Label>
                <Input
                  value={activeLanding.optionLabelTemplate}
                  onChange={(e) => updateActiveLanding({ optionLabelTemplate: e.target.value })}
                  className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[13px] font-medium text-[#344054]">{p.landingCta}</Label>
                <Input
                  value={activeLanding.ctaTitle}
                  onChange={(e) => updateActiveLanding({ ctaTitle: e.target.value })}
                  className="h-10 rounded-xl border-[#ececed] bg-[#fafafa] text-[13px]"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-[#344054]">{p.landingTerms}</Label>
              <textarea
                value={(activeLanding.terms ?? []).join('\n')}
                onChange={(e) =>
                  updateActiveLanding({
                    terms: e.target.value.split('\n').map((line) => line.trimEnd()),
                  })
                }
                rows={6}
                className="w-full rounded-xl border border-[#ececed] bg-[#fafafa] px-3 py-2 text-[13px]"
              />
              <p className="text-[12px] text-[#667085]">{p.landingTermsHint}</p>
            </div>
            <Button
              type="button"
              disabled={isSavingLanding || selectedId === 'new'}
              onClick={() => void handleSaveLanding()}
              className="h-10 w-fit rounded-xl bg-[#00B4CC] px-4 text-[13px] hover:bg-[#00B4CC]/90"
            >
              {isSavingLanding ? p.saving : p.saveLanding}
            </Button>
          </div>
        ) : null}
      </CoinSection>

      <CoinSaveBar
        onSave={() => void handleSave()}
        isSaving={isBusy}
        savingLabel={p.saving}
        saveLabel={selectedId === 'new' ? p.create : p.save}
        extra={
          selectedId !== 'new' ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={isActivating || statusUpper === 'ACTIVE'}
                onClick={() => void handleActivate()}
                className="h-10 rounded-xl bg-[#00B4CC] px-4 text-[13px] hover:bg-[#00B4CC]/90"
              >
                {isActivating ? p.activating : p.activate}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={isDisabling || statusUpper === 'DISABLED'}
                onClick={() => void handleDisable()}
                className="h-10 rounded-xl border-[#ececed] text-[13px]"
              >
                {isDisabling ? p.disabling : p.disable}
              </Button>
            </div>
          ) : null
        }
      />
    </div>
  )
}
