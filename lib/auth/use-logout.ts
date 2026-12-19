'use client'

import { useRouter } from 'next/navigation'
import { apiPost } from '@/lib/api/client'
import { useAuthStore } from '@/lib/store/auth-store'

/** Ends the session on the server (best effort), forgets it here, and goes to login. */
export function useLogout() {
  const router = useRouter()
  const clearSession = useAuthStore((state) => state.clearSession)
  return async () => {
    await apiPost('/api/auth/logout', undefined, { auth: false }).catch(() => null)
    clearSession()
    router.push('/login')
  }
}
