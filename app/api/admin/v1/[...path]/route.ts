import { forwardTo } from '@/lib/api/forward-route'

// The /admin/v1 endpoints are read-only.
const forward = forwardTo('/admin/v1')

export const GET = forward
