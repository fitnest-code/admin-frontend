'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronRight, FlaskConical, Loader2, Rocket } from 'lucide-react'
import { useAuthStore } from '@/lib/store/auth-store'
import { isProductionAdmin } from '@/lib/admin-env'
import { AuthShell } from '@/components/auth/auth-shell'

const STAFF_ROLES = new Set(['ROLE_ADMIN', 'ROLE_FITNEST_STAFF', 'ADMIN', 'FITNEST_STAFF'])

function isStaffRole(role: string | undefined | null): boolean {
  if (!role) return false
  const normalized = role.startsWith('ROLE_') ? role : `ROLE_${role}`
  return STAFF_ROLES.has(normalized) || STAFF_ROLES.has(role)
}

function SelectEnvironmentInner() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const user = useAuthStore((s) => s.user)
  const [error, setError] = useState<string | null>(null)
  const [loadingEnv, setLoadingEnv] = useState<'production' | 'development' | null>(null)

  const from = searchParams.get('from') ?? '/'
  const showPicker = isProductionAdmin() && isStaffRole(user?.role)

  useEffect(() => {
    if (!user) {
      router.replace('/login')
      return
    }
    // Gym admins / non-staff, or already on development deploy → skip picker
    if (!showPicker) {
      window.location.assign(from)
    }
  }, [user, showPicker, from, router])

  async function chooseProduction() {
    setError(null)
    setLoadingEnv('production')
    ;['fn_dev_switch_mobile', 'fn_dev_switch_password', 'fn_env_mobile', 'fn_env_password'].forEach((key) => sessionStorage.removeItem(key))
    window.location.assign(from)
  }

  async function chooseDevelopment() {
    setError(null)
    setLoadingEnv('development')

    const mobile = sessionStorage.getItem('fn_dev_switch_mobile')
      || sessionStorage.getItem('fn_env_mobile')
      || ''
    const password = sessionStorage.getItem('fn_dev_switch_password')
      || sessionStorage.getItem('fn_env_password')
      || ''

    if (!mobile || !password) {
      setError('Sessiya məlumatı tapılmadı. Yenidən daxil olun.')
      setLoadingEnv(null)
      return
    }

    try {
      const nameParts = (user?.name || '').trim().split(/\s+/)
      const res = await fetch('/api/auth/open-development', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile,
          password,
          firstName: nameParts[0] || undefined,
          lastName: nameParts.slice(1).join(' ') || undefined,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.message || 'Development mühitinə keçid alınmadı')
      }

      sessionStorage.removeItem('fn_dev_switch_mobile')
      sessionStorage.removeItem('fn_dev_switch_password')
      sessionStorage.removeItem('fn_env_mobile')
      sessionStorage.removeItem('fn_env_password')
      // Handoff URL includes a one-time fragment that sets cookies on admin-dev and opens /.
      window.location.assign(data.redirectUrl || 'https://admin-dev.fitnest.az/auth/accept')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xəta baş verdi')
      setLoadingEnv(null)
    }
  }

  if (!user || !showPicker) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-[#00B4CC]" />
      </div>
    )
  }

  const firstName = (user.name || '').trim().split(/\s+/)[0]

  return (
    <AuthShell>
      <div className="flex w-full max-w-[420px] flex-col animate-in fade-in-0 slide-in-from-bottom-2 duration-300 ease-out motion-reduce:animate-none">
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="text-[40px] leading-[48px] font-medium text-[#14234b] dark:text-white">Mühit seçin</h1>
          <p className="text-base leading-6 text-[#476c8c] dark:text-[#8fb1c6]">
            {firstName ? `Salam, ${firstName}. ` : ''}Hansı paneldə işləmək istəyirsiniz?
          </p>
        </div>

        <div className="mt-10 flex flex-col gap-3">
          <EnvOption
            icon={Rocket}
            title="Production"
            subtitle="Canlı məlumatlar · admin.fitnest.az"
            loading={loadingEnv === 'production'}
            disabled={loadingEnv !== null}
            onClick={chooseProduction}
          />
          <EnvOption
            icon={FlaskConical}
            title="Development"
            subtitle="Test mühiti · admin-dev.fitnest.az"
            loading={loadingEnv === 'development'}
            disabled={loadingEnv !== null}
            onClick={chooseDevelopment}
          />
        </div>

        {error && (
          <p role="alert" className="mt-5 rounded-[14px] bg-[#ff6a42]/10 px-4 py-3 text-sm text-[#d94a24] dark:text-[#ff7957]">
            {error}
          </p>
        )}
      </div>
    </AuthShell>
  )
}

function EnvOption({ icon: Icon, title, subtitle, loading, disabled, onClick }: {
  icon: typeof Rocket; title: string; subtitle: string; loading: boolean; disabled: boolean; onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group flex w-full cursor-pointer items-center gap-4 rounded-[14px] border border-[#011729]/10 bg-[#f1f6f9] p-4 text-left transition-[border-color,background-color,transform] duration-150 hover:border-[#00dbdb] hover:bg-white active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00dbdb] disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:active:scale-100 dark:border-white/10 dark:bg-[#0e2a40] dark:hover:border-[#00dbdb] dark:hover:bg-[#0e2a40]"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[10px] bg-[#14234b] text-white transition-colors group-hover:bg-[#00dbdb] group-hover:text-[#14234b] dark:bg-[#00dbdb] dark:text-[#14234b]">
        {loading ? <Loader2 size={20} className="animate-spin" /> : <Icon size={20} />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base leading-6 font-semibold text-[#14234b] dark:text-white">{title}</span>
        <span className="text-sm text-[#476c8c] dark:text-[#8fb1c6]">{subtitle}</span>
      </span>
      <ChevronRight size={20} className="shrink-0 text-[#476c8c] transition-transform group-hover:translate-x-0.5 dark:text-[#8fb1c6]" />
    </button>
  )
}

export default function SelectEnvironmentPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#00B4CC]" />
        </div>
      }
    >
      <SelectEnvironmentInner />
    </Suspense>
  )
}
