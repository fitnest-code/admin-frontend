import { NextRequest, NextResponse } from 'next/server'
import { applyAuthCookies, buildBackendUrl, parseAuthPayload, type ParsedAuthPayload } from '@/lib/auth/server-tokens'
import { ACCESS_TOKEN_COOKIE, SESSION_ONLY_COOKIE } from '@/lib/auth/cookies'

const STAFF_ROLES = new Set(['ROLE_ADMIN', 'ROLE_FITNEST_STAFF'])

function normalizeRole(role: string | undefined | null): string {
  if (!role) return ''
  const trimmed = role.trim()
  if (!trimmed) return ''
  return trimmed.startsWith('ROLE_') ? trimmed : `ROLE_${trimmed}`
}

function developmentIdentityUrl(): string | undefined {
  return (
    process.env.DEVELOPMENT_IDENTITY_URL?.trim() ||
    process.env.SIBLING_API_BASE_URL?.trim() ||
    undefined
  )
}

function staffAccessSecret(): string | undefined {
  return (
    process.env.STAFF_ACCESS_SECRET?.trim() ||
    process.env.ENV_SYNC_SECRET?.trim() ||
    undefined
  )
}

function developmentAdminUrl(): string {
  return (
    process.env.NEXT_PUBLIC_DEVELOPMENT_ADMIN_URL?.trim() ||
    process.env.NEXT_PUBLIC_SIBLING_ADMIN_URL?.trim() ||
    'https://admin-dev.fitnest.az'
  )
}

function toBase64Url(value: string): string {
  return Buffer.from(value, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

/**
 * Ensures the staff user exists in development identity, logs them in there,
 * and returns a handoff URL that lands on the development admin already authenticated.
 */
export async function POST(request: NextRequest) {
  const session: { prod?: ParsedAuthPayload } = {}
  const response = await openDevelopment(request, session)
  // The credential check below is a real login and replaces this browser's production session,
  // so hand the new one back whatever the outcome; otherwise the production tab gets logged out.
  if (session.prod) applyAuthCookies(response, session.prod, request.cookies.get(SESSION_ONLY_COOKIE)?.value === '1')
  return response
}

async function openDevelopment(request: NextRequest, session: { prod?: ParsedAuthPayload }) {
  try {
    // Only a signed-in production admin may open development, and only for their own account.
    if (!request.cookies.get(ACCESS_TOKEN_COOKIE)?.value) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
    }
    const body = await request.json()
    const mobile = String(body.mobile ?? '').trim()
    const password = String(body.password ?? '')
    const firstName = body.firstName ? String(body.firstName).slice(0, 50) : undefined
    const lastName = body.lastName ? String(body.lastName).slice(0, 50) : undefined

    if (!mobile || !password) {
      return NextResponse.json({ message: 'mobile and password are required' }, { status: 400 })
    }

    // The role is never taken from the client: re-check the credentials on production and use its role.
    const prodLogin = await fetch(buildBackendUrl('/api/v2/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ mobile, password, device_type: 'Web', device_id: 'admin-env-switch' }),
      cache: 'no-store',
    }).catch(() => null)
    const prodPayload = prodLogin?.ok ? await prodLogin.json().catch(() => null) : null
    let role = ''
    try {
      session.prod = parseAuthPayload(prodPayload ?? {})
      role = normalizeRole((session.prod.user as { role?: string } | null)?.role)
    } catch {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
    }
    if (!STAFF_ROLES.has(role)) {
      return NextResponse.json(
        { message: 'Only Fitnest staff can open the development admin' },
        { status: 403 },
      )
    }

    const identityBase = developmentIdentityUrl()
    const secret = staffAccessSecret()
    const adminUrl = developmentAdminUrl()

    if (!identityBase || !secret) {
      return NextResponse.json(
        {
          message:
            'Development access is not configured (DEVELOPMENT_IDENTITY_URL / STAFF_ACCESS_SECRET)',
        },
        { status: 503 },
      )
    }

    const ensureUrl = `${identityBase.replace(/\/$/, '')}/api/v1/internal/staff-access/ensure`
    let ensureResponse: Response
    try {
      ensureResponse = await fetch(ensureUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Staff-Access-Secret': secret,
        },
        body: JSON.stringify({
          mobile,
          password,
          role,
          firstName,
          lastName,
        }),
        cache: 'no-store',
      })
    } catch (err) {
      console.error('open-development: identity unreachable', err)
      return NextResponse.json(
        { message: 'Could not reach development identity' },
        { status: 502 },
      )
    }

    const ensurePayload = await ensureResponse.json().catch(() => null)
    if (!ensureResponse.ok) {
      return NextResponse.json(
        {
          message:
            ensurePayload?.message ||
            ensurePayload?.error?.message ||
            'Failed to prepare your development account',
        },
        { status: ensureResponse.status || 502 },
      )
    }

    let loginResponse: Response
    try {
      loginResponse = await fetch(`${identityBase.replace(/\/$/, '')}/api/v2/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          mobile,
          password,
          device_type: 'Web',
          device_id: 'admin-env-switch',
        }),
        cache: 'no-store',
      })
    } catch (err) {
      console.error('open-development: development login failed', err)
      return NextResponse.json(
        { message: 'Could not sign in to development' },
        { status: 502 },
      )
    }

    const loginPayload = await loginResponse.json().catch(() => null)
    if (!loginResponse.ok || !loginPayload) {
      return NextResponse.json(
        {
          message:
            loginPayload?.message ||
            loginPayload?.error?.message ||
            'Development login failed after account sync',
        },
        { status: loginResponse.status || 502 },
      )
    }

    let parsed
    try {
      parsed = parseAuthPayload(loginPayload)
    } catch {
      return NextResponse.json(
        { message: 'Development login did not return tokens' },
        { status: 502 },
      )
    }

    const handoff = toBase64Url(
      JSON.stringify({
        access_token: parsed.accessToken,
        refresh_token: parsed.refreshToken,
        user: parsed.user,
      }),
    )

    return NextResponse.json({
      ok: true,
      redirectUrl: `${adminUrl.replace(/\/$/, '')}/auth/accept#p=${handoff}`,
      user: parsed.user,
    })
  } catch (error) {
    return NextResponse.json(
      { message: 'Unexpected error opening development' },
      { status: 500 },
    )
  }
}
