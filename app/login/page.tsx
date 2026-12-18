'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Check, Eye, EyeOff, Loader2 } from 'lucide-react'
import { ApiError, apiPost } from '@/lib/api/client'
import { useLoginMutation } from '@/modules/auth'
import { isProductionAdmin } from '@/lib/admin-env'
import { cn } from '@/lib/utils'

type RecoveryStep = 'LOGIN' | 'FORGOT' | 'OTP' | 'RESET'

// ── Inner component — needs useSearchParams, must be inside Suspense ──────────
function LoginForm() {
  const router       = useRouter()
  const searchParams = useSearchParams()

  const [mobile,   setMobile]   = useState('') // the 9 digits after +994
  const fullMobile = `+994${mobile}`
  const [password, setPassword] = useState('')
  const [showPwd,  setShowPwd]  = useState(false)
  const [remember, setRemember] = useState(true)
  const [error,    setError]    = useState<string | null>(null)
  const loginMutation = useLoginMutation()
  const loading = loginMutation.isPending

  // Recovery Flow States
  const [step, setStep] = useState<RecoveryStep>('LOGIN')
  const [otpSessionId, setOtpSessionId] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [showConfirmPwd, setShowConfirmPwd] = useState(false)
  const [recoveryLoading, setRecoveryLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  const handleBackToLogin = () => {
    setError(null)
    setSuccessMessage(null)
    setStep('LOGIN')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccessMessage(null)

    if (!mobile || !password.trim()) {
      setError('Mobil nömrə və şifrə boş ola bilməz.')
      return
    }
    if (!MOBILE_RE.test(fullMobile)) {
      setError('Yanlış mobil nömrə. Nümunə: 50 123 45 67')
      return
    }

    try {
      const result = await loginMutation.mutateAsync({ mobile: fullMobile, password: password.trim(), remember })
      const role = result.user?.role ?? ''
      const normalized = role.startsWith('ROLE_') ? role : `ROLE_${role}`
      const isStaff = normalized === 'ROLE_ADMIN' || normalized === 'ROLE_FITNEST_STAFF'
      const from = searchParams.get('from') ?? '/'

      // Fitnest staff/admin on production admin → choose environment
      if (isStaff && isProductionAdmin()) {
        sessionStorage.setItem('fn_dev_switch_mobile', fullMobile)
        sessionStorage.setItem('fn_dev_switch_password', password.trim())
        const selectUrl = new URL('/select-environment', window.location.origin)
        selectUrl.searchParams.set('from', from)
        window.location.assign(selectUrl.toString())
        return
      }

      window.location.assign(from)
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setError('Mobil nömrə və ya şifrə yanlışdır.')
        } else if (err.status === 429) {
          setError('Çox sayda giriş cəhdi var. Bir az sonra yenidən yoxlayın.')
        } else {
          setError(err.message || 'Giriş zamanı xəta baş verdi. Yenidən cəhd edin.')
        }
      } else {
        setError('Giriş zamanı xəta baş verdi. Yenidən cəhd edin.')
      }
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!mobile) {
      setError('Mobil nömrə boş ola bilməz.')
      return
    }
    if (!MOBILE_RE.test(fullMobile)) {
      setError('Yanlış mobil nömrə. Nümunə: 50 123 45 67')
      return
    }

    setRecoveryLoading(true)
    try {
      const res = await apiPost<{ success: { details: { otp_session_id: string } } }>(
        '/auth/password-recovery/admin/forgot-password',
        { mobile: fullMobile },
        { auth: false }
      )
      const sessionId = res?.success?.details?.otp_session_id
      if (sessionId) {
        setOtpSessionId(sessionId)
        setStep('OTP')
      } else {
        setError('Sessiya ID-si tapılmadı.')
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'Xəta baş verdi.')
      } else {
        setError('Sorğu zamanı xəta baş verdi.')
      }
    } finally {
      setRecoveryLoading(false)
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!otpCode.trim()) {
      setError('Təsdiq kodu boş ola bilməz.')
      return
    }
    if (!/^\d{4}$/.test(otpCode.trim())) {
      setError('Təsdiq kodu 4 rəqəmli olmalıdır.')
      return
    }

    setRecoveryLoading(true)
    try {
      const res = await apiPost<{ reset_token?: string }>(
        '/auth/otp/verify',
        {
          otp_session_id: otpSessionId,
          otp_code: otpCode.trim(),
        },
        { auth: false }
      )
      const token = res?.reset_token
      if (token) {
        setResetToken(token)
        setStep('RESET')
      } else {
        setError('Sıfırlama tokeni tapılmadı.')
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'Yanlış təsdiq kodu.')
      } else {
        setError('Doğrulama zamanı xəta baş verdi.')
      }
    } finally {
      setRecoveryLoading(false)
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!newPassword.trim() || !confirmPassword.trim()) {
      setError('Şifrə alanları boş ola bilməz.')
      return
    }
    if (newPassword.length < 8) {
      setError('Şifrə ən az 8 simvol olmalıdır.')
      return
    }
    if (/\s/.test(newPassword)) {
      setError('Şifrədə boşluq simvolu ola bilməz.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Şifrələr eyni deyil.')
      return
    }

    setRecoveryLoading(true)
    try {
      await apiPost(
        '/auth/password-recovery/admin/reset-password',
        {
          reset_token: resetToken,
          newPassword: newPassword,
        },
        { auth: false }
      )
      setSuccessMessage('Şifrə uğurla sıfırlandı. Yeni şifrənizlə daxil ola bilərsiniz.')
      setStep('LOGIN')
      setPassword('')
      setOtpCode('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'Şifrə sıfırlanarkən xəta baş verdi.')
      } else {
        setError('Şifrə sıfırlanarkən xəta baş verdi.')
      }
    } finally {
      setRecoveryLoading(false)
    }
  }

  const busy = step === 'LOGIN' ? loading : recoveryLoading

  return (
    <div key={step} className="flex w-full max-w-[420px] flex-col animate-in fade-in-0 slide-in-from-bottom-2 duration-300 ease-out motion-reduce:animate-none">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-[40px] leading-[48px] font-medium text-[#14234b] dark:text-white">{COPY[step].title}</h1>
        <p className="text-base leading-6 text-[#476c8c] dark:text-[#8fb1c6]">{COPY[step].subtitle}</p>
      </div>

      <form
        onSubmit={{ LOGIN: handleSubmit, FORGOT: handleForgotPassword, OTP: handleVerifyOtp, RESET: handleResetPassword }[step]}
        className="mt-10 flex flex-col gap-5"
        noValidate
      >
        {(step === 'LOGIN' || step === 'FORGOT') && (
          <Field id="mobile" label="Mobil nömrə">
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 border-r border-[#011729]/15 pr-3 text-base text-[#14234b] dark:border-white/15 dark:text-white">+994</span>
              <input
                id="mobile"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={formatMobile(mobile)}
                onChange={(e) => setMobile(toNineDigits(e.target.value))}
                placeholder="50 123 45 67"
                aria-invalid={!!error || undefined}
                className={cn(FIELD_CLASS, 'pl-[76px]')}
              />
            </div>
          </Field>
        )}

        {step === 'LOGIN' && (
          <>
            <Field id="password" label="Şifrə">
              <PasswordInput id="password" autoComplete="current-password" value={password} onChange={setPassword} shown={showPwd} onToggle={() => setShowPwd((p) => !p)} invalid={!!error} />
            </Field>
            <label className="flex w-fit cursor-pointer items-center gap-3 text-sm text-[#14234b] select-none dark:text-white">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="peer sr-only"
              />
              <span className="flex size-5 items-center justify-center rounded-[6px] border border-[#011729]/25 bg-white text-transparent transition-[background-color,border-color,color,transform] duration-150 active:scale-90 peer-checked:border-[#14234b] peer-checked:bg-[#14234b] peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-[#00dbdb] dark:border-white/30 dark:bg-transparent dark:peer-checked:border-[#00dbdb] dark:peer-checked:bg-[#00dbdb] dark:peer-checked:text-[#14234b]">
                <Check size={14} strokeWidth={3} />
              </span>
              Məni xatırla
            </label>
          </>
        )}

        {step === 'OTP' && (
          <Field id="otp-code" label="Təsdiq kodu">
            <input
              id="otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
              placeholder="0000"
              aria-invalid={!!error || undefined}
              className={cn(FIELD_CLASS, 'text-center text-lg font-medium tracking-[0.6em]')}
            />
          </Field>
        )}

        {step === 'RESET' && (
          <>
            <Field id="new-password" label="Yeni şifrə">
              <PasswordInput id="new-password" autoComplete="new-password" value={newPassword} onChange={setNewPassword} shown={showNewPwd} onToggle={() => setShowNewPwd((p) => !p)} invalid={!!error} />
            </Field>
            <Field id="confirm-password" label="Şifrənin təkrarı">
              <PasswordInput id="confirm-password" autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} shown={showConfirmPwd} onToggle={() => setShowConfirmPwd((p) => !p)} invalid={!!error} />
            </Field>
          </>
        )}

        {error && (
          <p role="alert" className="rounded-[14px] bg-[#ff6a42]/10 px-4 py-3 text-sm text-[#d94a24] dark:text-[#ff7957]">
            {error}
          </p>
        )}
        {step === 'LOGIN' && successMessage && (
          <p role="status" className="rounded-[14px] bg-[#00dbdb]/10 px-4 py-3 text-sm text-[#007a85] dark:text-[#00dbdb]">
            {successMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#14234b] px-4 text-base leading-6 font-semibold text-white shadow-[0_6px_16px_-8px_rgba(20,35,75,0.6)] transition-[background-color,color,transform,box-shadow] duration-150 ease-out active:scale-[0.98] active:shadow-none motion-reduce:transition-colors motion-reduce:active:scale-100 hover:bg-[#00dbdb] hover:text-[#14234b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00dbdb] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#00dbdb] dark:text-[#14234b] dark:hover:bg-white dark:focus-visible:ring-offset-[#011729]"
        >
          {busy && <Loader2 size={16} className="animate-spin" />}
          {busy ? COPY[step].busy : COPY[step].action}
        </button>

        {step === 'LOGIN' && (
          <button
            type="button"
            onClick={() => {
              setError(null)
              setSuccessMessage(null)
              setStep('FORGOT')
            }}
            className="mx-auto cursor-pointer rounded-md px-2 py-1 text-center text-sm font-medium text-[#476c8c] underline-offset-4 transition-[color,transform] duration-150 hover:text-[#14234b] hover:underline active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00dbdb] motion-reduce:active:scale-100 dark:text-[#8fb1c6] dark:hover:text-white"
          >
            Şifrəni unutmusunuz?
          </button>
        )}
        {step !== 'LOGIN' && (
          <button
            type="button"
            onClick={step === 'OTP' ? () => { setError(null); setStep('FORGOT') } : handleBackToLogin}
            className="mx-auto cursor-pointer rounded-md px-2 py-1 text-center text-sm font-medium text-[#476c8c] underline-offset-4 transition-[color,transform] duration-150 hover:text-[#14234b] hover:underline active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00dbdb] motion-reduce:active:scale-100 dark:text-[#8fb1c6] dark:hover:text-white"
          >
            {step === 'OTP' ? 'Geri qayıt' : 'Daxil olma ekranına qayıt'}
          </button>
        )}
      </form>
    </div>
  )
}

const MOBILE_RE = /^\+994(?:10|50|51|55|60|70|77|99)\d{7}$/

/** Keeps the 9 digits after +994, also from a pasted 0501234567 or +994501234567. */
function toNineDigits(raw: string): string {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('994')) d = d.slice(3)
  if (d.startsWith('0')) d = d.slice(1)
  return d.slice(0, 9)
}

/** 501234567 → "50 123 45 67" */
const formatMobile = (d: string) => [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(' ')

const COPY: Record<RecoveryStep, { title: string; subtitle: string; action: string; busy: string }> = {
  LOGIN:  { title: 'Daxil ol',         subtitle: 'Davam etmək üçün hesabınıza daxil olun',           action: 'Daxil ol',       busy: 'Giriş edilir...' },
  FORGOT: { title: 'Şifrəni bərpa et', subtitle: 'Mobil nömrənizi yazın, sizə təsdiq kodu göndərək', action: 'Kod göndər',     busy: 'Göndərilir...' },
  OTP:    { title: 'Təsdiq kodu',      subtitle: 'Mobil nömrənizə göndərilən 4 rəqəmli kodu yazın',  action: 'Təsdiqlə',       busy: 'Yoxlanılır...' },
  RESET:  { title: 'Yeni şifrə',       subtitle: 'Ən azı 8 simvol, boşluqsuz',                       action: 'Şifrəni yenilə', busy: 'Yenilənir...' },
}

// Same field as the landing site's forms (components/common/field.ts there).
const FIELD_CLASS =
  'w-full rounded-[14px] border border-[#011729]/10 bg-[#f1f6f9] p-4 text-base leading-6 text-[#011729] outline-none transition-colors placeholder:text-[#011729]/45 hover:border-[#011729]/25 focus:border-[#00dbdb] aria-invalid:border-[#ff6a42] dark:border-white/10 dark:bg-[#0e2a40] dark:text-white dark:placeholder:text-white/40 dark:hover:border-white/25 dark:focus:border-[#00dbdb]'

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-[#476c8c] dark:text-[#8fb1c6]">{label}</label>
      {children}
    </div>
  )
}

function PasswordInput({ id, autoComplete, value, onChange, shown, onToggle, invalid }: {
  id: string; autoComplete: string; value: string; onChange: (v: string) => void; shown: boolean; onToggle: () => void; invalid: boolean
}) {
  return (
    <div className="relative">
      <input
        id={id}
        type={shown ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        className={cn(FIELD_CLASS, 'pr-12')}
      />
      <button
        type="button"
        onClick={onToggle}
        className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-md p-1 text-[#476c8c] transition-[color,transform] duration-150 active:scale-90 hover:text-[#14234b] dark:text-[#8fb1c6] dark:hover:text-white"
        aria-label={shown ? 'Şifrəni gizlət' : 'Şifrəni göstər'}
      >
        {shown ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  )
}

const LEGAL_LINKS = [
  { label: 'Məxfilik siyasəti', href: 'https://fitnest.az/az/privacy' },
  { label: 'Şərtlər', href: 'https://fitnest.az/az/terms' },
  { label: 'FAQ', href: 'https://fitnest.az/az/faq' },
]

// ── Page wrapper ──────────────────────────────────────────────────────────────
export default function LoginPage() {
  return (
    <main className="grid min-h-screen bg-white text-[#011729] lg:grid-cols-2 dark:bg-[#011729] dark:text-white">
      <section className="flex min-h-screen flex-col px-6 py-8 sm:px-10">
        <div className="flex flex-1 items-center justify-center py-10">
          <Suspense fallback={<div className="h-14 w-full max-w-[420px] animate-pulse rounded-[14px] bg-[#f1f6f9] dark:bg-[#0e2a40]" />}>
            <LoginForm />
          </Suspense>
        </div>

        <nav aria-label="Hüquqi məlumat" className="flex justify-center gap-6 text-sm text-[#476c8c] dark:text-[#8fb1c6]">
          {LEGAL_LINKS.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-[#14234b] dark:hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>
      </section>

      <section className="relative m-4 hidden overflow-hidden rounded-[28px] bg-[#011729] lg:block">
        <img src="/brand/login-gym.webp" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(1,23,41,0)_40%,rgba(1,23,41,0.85)_100%)]" />
        <span className="absolute top-6 right-6 flex size-14 items-center justify-center rounded-full bg-white shadow-lg">
          <img src="/brand/fitnest-mark.svg" alt="" width={30} height={30} />
        </span>
        <div className="absolute right-12 bottom-12 left-12">
          <p className="text-[52px] leading-[60px] font-light tracking-tight text-white">
            Bütün zallar,<br />bir <span className="font-bold">paneldə</span>
          </p>
        </div>
      </section>
    </main>
  )
}
