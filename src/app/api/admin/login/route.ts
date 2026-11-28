import { NextRequest, NextResponse } from 'next/server'
import {
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  getSafeAdminReturnTo,
  isAdminSessionConfigured,
} from '@/lib/admin-session'

const MAX_BODY_BYTES = 4096

function isAdminLoginConfigured(): boolean {
  return Boolean(
    process.env.ADMIN_USERNAME &&
      process.env.ADMIN_PASSWORD &&
      isAdminSessionConfigured(),
  )
}

async function constantTimeEqual(candidate: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder()
  const [candidateHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(candidate)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ])
  const candidateBytes = new Uint8Array(candidateHash)
  const expectedBytes = new Uint8Array(expectedHash)
  let difference = 0
  for (let index = 0; index < candidateBytes.length; index += 1) {
    difference |= candidateBytes[index] ^ expectedBytes[index]
  }
  return difference === 0
}

export async function POST(request: NextRequest) {
  if (!isAdminLoginConfigured()) {
    return NextResponse.json(
      { error: 'Admin authentication is not configured on this server.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Request is too large.' }, { status: 413 })
  }

  let body: unknown
  try {
    const rawBody = await request.text()
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'Request is too large.' }, { status: 413 })
    }
    body = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: 'Invalid login request.' }, { status: 400 })
  }

  if (typeof body !== 'object' || body === null) {
    return NextResponse.json({ error: 'Invalid login request.' }, { status: 400 })
  }

  const candidate = body as { username?: unknown; password?: unknown; returnTo?: unknown }
  const username = typeof candidate.username === 'string' ? candidate.username : ''
  const password = typeof candidate.password === 'string' ? candidate.password : ''
  const [usernameMatches, passwordMatches] = await Promise.all([
    constantTimeEqual(username, process.env.ADMIN_USERNAME!),
    constantTimeEqual(password, process.env.ADMIN_PASSWORD!),
  ])

  if (!(usernameMatches && passwordMatches)) {
    return NextResponse.json(
      { error: 'Invalid username or password.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const session = await createAdminSession()
  const response = NextResponse.json(
    { redirectTo: getSafeAdminReturnTo(candidate.returnTo) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
  response.cookies.set(ADMIN_SESSION_COOKIE, session.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: session.maxAge,
  })
  return response
}
