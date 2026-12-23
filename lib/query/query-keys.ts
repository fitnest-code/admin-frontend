export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  gyms: {
    all: ['gyms'] as const,
    list: (params?: Record<string, unknown>) => ['gyms', 'list', params ?? {}] as const,
    byId: (id: string) => ['gyms', id] as const,
  },
  customers: {
    all: ['customers'] as const,
    list: (params?: Record<string, unknown>) => ['customers', 'list', params ?? {}] as const,
    packageNames: ['customers', 'package-names'] as const,
    statistics: ['customers', 'statistics'] as const,
    byId: (id: string) => ['customers', id] as const,
    subscription: (userId: string) => ['customers', userId, 'subscription'] as const,
    payments: (userId: string) => ['customers', userId, 'payments'] as const,
    qrHistory: (userId: string) => ['customers', userId, 'qr-history'] as const,
  },
  stores: {
    all: ['stores'] as const,
    list: (params?: Record<string, unknown>) => ['stores', 'list', params ?? {}] as const,
    byId: (id: string) => ['stores', id] as const,
  },
  subscriptions: {
    all: ['subscriptions'] as const,
    list: (params?: Record<string, unknown>) => ['subscriptions', 'list', params ?? {}] as const,
    byId: (id: string) => ['subscriptions', id] as const,
  },
  legal: {
    documents: ['legal', 'documents'] as const,
    consents: ['legal', 'consents'] as const,
  },
  support: {
    contactDetails: ['support', 'contactDetails'] as const,
  },
  bmiRequests: {
    all: ['bmi-requests'] as const,
    list: (params?: Record<string, unknown>) => ['bmi-requests', 'list', params ?? {}] as const,
    filters: ['bmi-requests', 'filters'] as const,
  },
  partnerApplications: {
    all: ['partner-applications'] as const,
    list: (params?: Record<string, unknown>) => ['partner-applications', 'list', params ?? {}] as const,
    filters: ['partner-applications', 'filters'] as const,
  },
  bolOde: {
    all: ['bol-ode'] as const,
    list: (params?: Record<string, unknown>) => ['bol-ode', 'list', params ?? {}] as const,
    counts: () => ['bol-ode', 'counts'] as const,
    detail: (id: string | number) => ['bol-ode', 'detail', id] as const,
    history: (id: string | number) => ['bol-ode', 'history', id] as const,
  },
  abbBnpl: {
    all: ['abb-bnpl'] as const,
    list: (params?: Record<string, unknown>) => ['abb-bnpl', 'list', params ?? {}] as const,
    counts: () => ['abb-bnpl', 'counts'] as const,
    detail: (reference: string) => ['abb-bnpl', 'detail', reference] as const,
  },
  dashboard: {
    all: ['dashboard'] as const,
    kpiSummary: () => ['dashboard', 'kpi-summary'] as const,
    qrScans: (period: string) => ['dashboard', 'qr-scans', period] as const,
    income: (period: string) => ['dashboard', 'income', period] as const,
    customerGrowth: (period: string) => ['dashboard', 'customer-growth', period] as const,
    v2Summary: (dateFrom: string, dateTo: string) =>
      ['dashboard', 'v2-summary', dateFrom, dateTo] as const,
    newRegistrations: (dateFrom: string, dateTo: string) =>
      ['dashboard', 'new-registrations', dateFrom, dateTo] as const,
    list: (name: string, params: object) => ['dashboard', 'list', name, params] as const,
    campaignReport: (campaignCode: string, dateFrom: string, dateTo: string) =>
      ['dashboard', 'campaign-report', campaignCode, dateFrom, dateTo] as const,
  },
} as const
