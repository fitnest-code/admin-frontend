import { NextRequest, NextResponse } from 'next/server'
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth/cookies'
import { assertAuthEnv, buildBackendUrl } from '@/lib/auth/server-tokens'

type RouteContext = {
  params: Promise<{ path: string[] }>
}

function pickForwardHeaders(
  request: NextRequest,
  options?: { omitContentType?: boolean },
) {
  const headers = new Headers()
  headers.set('Accept', request.headers.get('accept') ?? 'application/json')

  const acceptLanguage = request.headers.get('accept-language')
  if (acceptLanguage) {
    headers.set('Accept-Language', acceptLanguage)
  }

  if (!options?.omitContentType) {
    const contentType = request.headers.get('content-type')
    if (contentType) {
      headers.set('Content-Type', contentType)
    }
  }

  const authorization =
    request.headers.get('authorization') ??
    (() => {
      const accessFromCookie = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value
      if (!accessFromCookie) return null
      return `Bearer ${accessFromCookie}`
    })()

  if (authorization) {
    headers.set('Authorization', authorization)
  }

  return headers
}

/** Route handler that forwards to the backend under `prefix` (e.g. '/api/v2'), with the cookie token as Bearer. */
export function forwardTo(prefix: string) {
  return (request: NextRequest, context: RouteContext) => forward(prefix, request, context)
}

async function forward(prefix: string, request: NextRequest, context: RouteContext) {
  try {
    assertAuthEnv()
    const { path } = await context.params
    if (path.some((segment) => segment === '.' || segment === '..')) {
      return NextResponse.json({ message: 'Invalid path' }, { status: 400 })
    }
    const targetPath = `${prefix}/${path.filter(Boolean).map(encodeURIComponent).join('/')}`

    const targetUrl = new URL(buildBackendUrl(targetPath))
    targetUrl.search = request.nextUrl.search

    const method = request.method.toUpperCase()

    let body: BodyInit | undefined
    let useStreamDuplex = false

    if (method === 'GET' || method === 'HEAD') {
      body = undefined
    } else {
      body = request.body ?? undefined
      useStreamDuplex = body != null
    }

    const forwardHeaders = pickForwardHeaders(request, {
      omitContentType: false,
    })

    const backendResponse = await fetch(targetUrl.toString(), {
      method,
      headers: forwardHeaders,
      body,
      cache: 'no-store',
      ...(useStreamDuplex ? { duplex: 'half' } : {}),
    } as RequestInit & { duplex?: string })

    const status = backendResponse.status
    if (status === 204) {
      return new NextResponse(null, { status: 204 })
    }

    const responseHeaders = new Headers()
    const responseType = backendResponse.headers.get('content-type')
    // Lets the backend decide caching (e.g. the gym QR image); absent for JSON, which then stays uncached.
    const cacheControl = backendResponse.headers.get('cache-control')
    if (cacheControl) responseHeaders.set('cache-control', cacheControl)
    if (responseType) {
      responseHeaders.set('content-type', responseType)
      return new NextResponse(backendResponse.body, {
        status,
        headers: responseHeaders
      })
    }

    const arrayBuffer = await backendResponse.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    return new NextResponse(buffer, { 
      status, 
      headers: responseHeaders 
    })
  } catch (error) {
    console.error('API proxy error:', error)
    return NextResponse.json({ message: 'Proxy error' }, { status: 500 })
  }
}
