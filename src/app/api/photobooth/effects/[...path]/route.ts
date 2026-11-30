import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const MAX_REQUEST_BYTES = 12 * 1024 * 1024
const GET_ENDPOINTS = new Set(['effects', 'health'])
const POST_ENDPOINTS = new Set(['process', 'enhance', 'face-detection'])

type RouteContext = {
  params: Promise<{ path: string[] }>
}

class RequestTooLargeError extends Error {}

async function readLimitedBody(request: Request): Promise<ArrayBuffer> {
  const declaredLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    throw new RequestTooLargeError()
  }

  const reader = request.body?.getReader()
  if (!reader) return new ArrayBuffer(0)

  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_REQUEST_BYTES) {
      await reader.cancel()
      throw new RequestTooLargeError()
    }
    chunks.push(value)
  }

  const body = new ArrayBuffer(total)
  const bytes = new Uint8Array(body)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return body
}

async function proxy(request: Request, context: RouteContext, method: 'GET' | 'POST') {
  const { path } = await context.params
  const endpoint = path.join('/')
  const allowedEndpoints = method === 'GET' ? GET_ENDPOINTS : POST_ENDPOINTS

  if (path.length !== 1 || !allowedEndpoints.has(endpoint)) {
    return NextResponse.json({ error: 'Unknown photo-processing endpoint.' }, { status: 404 })
  }

  const serviceBaseUrl = process.env.PHOTOBOOTH_EFFECTS_API_URL ?? 'http://127.0.0.1:8000'
  const servicePath = method === 'GET'
    ? endpoint === 'effects' ? '/api/effects' : '/api/health'
    : `/api/effects/${endpoint}`
  let body: ArrayBuffer | undefined

  if (method === 'POST') {
    try {
      body = await readLimitedBody(request)
    } catch (error) {
      if (error instanceof RequestTooLargeError) {
        return NextResponse.json({ error: 'The uploaded image is too large.' }, { status: 413 })
      }
      return NextResponse.json({ error: 'The uploaded image could not be read.' }, { status: 400 })
    }
  }

  try {
    const upstream = await fetch(new URL(servicePath, serviceBaseUrl), {
      method,
      headers: method === 'POST' && request.headers.has('content-type')
        ? { 'content-type': request.headers.get('content-type')! }
        : undefined,
      body: method === 'POST' ? body : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    })
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    const contentType = upstream.headers.get('content-type')
    if (contentType) headers.set('Content-Type', contentType)
    return new Response(upstream.body, { status: upstream.status, headers })
  } catch {
    return NextResponse.json(
      { error: 'The photo-processing service is unavailable. The camera and browser filters are still ready.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}

export function GET(request: Request, context: RouteContext) {
  return proxy(request, context, 'GET')
}

export function POST(request: Request, context: RouteContext) {
  return proxy(request, context, 'POST')
}
