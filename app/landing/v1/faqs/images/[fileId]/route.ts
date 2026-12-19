import { buildBackendUrl } from '@/lib/auth/server-tokens'

type RouteContext = { params: Promise<{ fileId: string }> }

/** Pictures of FAQ categories, under the same address the backend gives. They are public on the website too. */
export async function GET(_request: Request, { params }: RouteContext) {
  const { fileId } = await params
  if (!/^[1-9][0-9]{0,18}$/.test(fileId)) return new Response(null, { status: 404 })

  const image = await fetch(buildBackendUrl(`/landing/v1/faqs/images/${fileId}`), {
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null)
  const type = image?.headers.get('content-type') ?? ''
  if (!image?.ok || !type.startsWith('image/')) return new Response(null, { status: 404 })

  return new Response(image.body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
