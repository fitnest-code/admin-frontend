import { NextRequest, NextResponse } from 'next/server'
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth/cookies'
import { assertAuthEnv, buildBackendUrl } from '@/lib/auth/server-tokens'
import { buildVersionedApiPath } from '@/lib/gyms/api-paths'

type RouteContext = {
  params: Promise<{ path: string[] }>
}

function buildTargetPath(pathParts: string[]) {
  return buildVersionedApiPath('v3', pathParts)
}

function pickForwardHeaders(
  request: NextRequest,
) {
  const headers = new Headers()
  headers.set('Accept', request.headers.get('accept') ?? 'application/json')

  const acceptLanguage = request.headers.get('accept-language')
  if (acceptLanguage) {
    headers.set('Accept-Language', acceptLanguage)
  }

  const contentType = request.headers.get('content-type')
  if (contentType) {
    headers.set('Content-Type', contentType)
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

async function forward(request: NextRequest, context: RouteContext) {
  try {
    assertAuthEnv()
    const { path } = await context.params
    const targetUrl = new URL(buildBackendUrl(buildTargetPath(path)))
    targetUrl.search = request.nextUrl.search

    const method = request.method.toUpperCase()
    let body: BodyInit | undefined
    if (method !== 'GET' && method !== 'HEAD') {
      body = request.body ?? undefined
    }

    const backendResponse = await fetch(targetUrl.toString(), {
      method,
      headers: pickForwardHeaders(request),
      body,
      cache: 'no-store',
      ...(body != null ? { duplex: 'half' } : {}),
    } as RequestInit & { duplex?: string })

    const status = backendResponse.status
    if (status === 204) {
      return new NextResponse(null, { status: 204 })
    }

    const responseHeaders = new Headers()
    const responseType = backendResponse.headers.get('content-type')
    if (responseType) {
      responseHeaders.set('content-type', responseType)
      return new NextResponse(backendResponse.body, { status, headers: responseHeaders })
    }

    return new NextResponse(Buffer.from(await backendResponse.arrayBuffer()), {
      status,
      headers: responseHeaders,
    })
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : 'Proxy error' },
      { status: 500 },
    )
  }
}

export async function GET(request: NextRequest, context: RouteContext) {
  return forward(request, context)
}

export async function POST(request: NextRequest, context: RouteContext) {
  return forward(request, context)
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return forward(request, context)
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return forward(request, context)
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return forward(request, context)
}
