import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiGet, apiPost, apiPut } from '@/lib/api/client'

const BASE = '/api/v2/admin/pricing-campaigns'

export type PricingCampaignLocalized = {
  az: string
  ru: string
  en: string
}

export type PricingDiscount = {
  months: number
  percent: number
}

export type AdminPricingCampaignRequest = {
  code: string
  /** Optional campaign type (e.g. BLACK_FRIDAY); kept so older apps still recognize the campaign. */
  type?: string
  startsAt: string
  endsAt: string
  /** Ignored for price-derived campaigns (yeni_il_2027); omitted from their payload. */
  maxPercent?: number
  discounts?: PricingDiscount[]
  name: PricingCampaignLocalized
  bannerTitle: PricingCampaignLocalized
  bannerImageUrl: string
  bannerImageUrlDark: string
  storyImageUrl: string
  pushTitle: PricingCampaignLocalized
  pushBody: PricingCampaignLocalized
  pushLast12hTitle: PricingCampaignLocalized
  pushLast12hBody: PricingCampaignLocalized
}

export type AdminPricingCampaignResponse = Omit<
  AdminPricingCampaignRequest,
  'type' | 'maxPercent' | 'discounts'
> & {
  id: string
  type: string
  status: string
  maxPercent: number
  discounts: PricingDiscount[]
  createdAt: string
  updatedAt: string
}

export type AdminPricingCampaignLandingLocale = {
  locale: string
  title: string
  headline: string
  subtitle: string
  optionLabelTemplate: string
  ctaTitle: string
  terms: string[]
}

export type AdminPricingCampaignLandingResponse = {
  campaignId: string
  locales: AdminPricingCampaignLandingLocale[]
}

const listKey = ['pricing-campaigns'] as const
const detailKey = (id: string) => ['pricing-campaigns', id] as const
const landingKey = (id: string) => ['pricing-campaigns', id, 'landing'] as const

export function usePricingCampaigns() {
  return useQuery({
    queryKey: listKey,
    queryFn: () => apiGet<AdminPricingCampaignResponse[]>(BASE),
  })
}

export function usePricingCampaign(id: string | null | undefined) {
  return useQuery({
    queryKey: detailKey(id ?? ''),
    queryFn: () => apiGet<AdminPricingCampaignResponse>(`${BASE}/${id}`),
    enabled: Boolean(id),
  })
}

export function usePricingCampaignLanding(id: string | null | undefined) {
  return useQuery({
    queryKey: landingKey(id ?? ''),
    queryFn: () => apiGet<AdminPricingCampaignLandingResponse>(`${BASE}/${id}/landing`),
    enabled: Boolean(id) && id !== 'new',
  })
}

function invalidateAll(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: listKey })
}

export function usePricingCampaignMutations() {
  const queryClient = useQueryClient()

  const createMutation = useMutation({
    mutationFn: (payload: AdminPricingCampaignRequest) =>
      apiPost<AdminPricingCampaignResponse>(BASE, payload),
    onSuccess: (data) => {
      invalidateAll(queryClient)
      queryClient.setQueryData(detailKey(data.id), data)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AdminPricingCampaignRequest }) =>
      apiPut<AdminPricingCampaignResponse>(`${BASE}/${id}`, payload),
    onSuccess: (data) => {
      invalidateAll(queryClient)
      queryClient.setQueryData(detailKey(data.id), data)
    },
  })

  const activateMutation = useMutation({
    mutationFn: (id: string) => apiPost<AdminPricingCampaignResponse>(`${BASE}/${id}/activate`),
    onSuccess: (data) => {
      invalidateAll(queryClient)
      queryClient.setQueryData(detailKey(data.id), data)
    },
  })

  const disableMutation = useMutation({
    mutationFn: (id: string) => apiPost<AdminPricingCampaignResponse>(`${BASE}/${id}/disable`),
    onSuccess: (data) => {
      invalidateAll(queryClient)
      queryClient.setQueryData(detailKey(data.id), data)
    },
  })

  const landingMutation = useMutation({
    mutationFn: ({
      id,
      locales,
    }: {
      id: string
      locales: AdminPricingCampaignLandingLocale[]
    }) => apiPut<AdminPricingCampaignLandingResponse>(`${BASE}/${id}/landing`, locales),
    onSuccess: (data) => {
      queryClient.setQueryData(landingKey(data.campaignId), data)
    },
  })

  return {
    createCampaign: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateCampaign: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    activateCampaign: activateMutation.mutateAsync,
    isActivating: activateMutation.isPending,
    disableCampaign: disableMutation.mutateAsync,
    isDisabling: disableMutation.isPending,
    saveLanding: landingMutation.mutateAsync,
    isSavingLanding: landingMutation.isPending,
  }
}
