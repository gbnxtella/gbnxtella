import { NextRequest, NextResponse } from 'next/server'
import {
  SPOTIFY_OWNER_SESSION_COOKIE,
  SPOTIFY_OWNER_SESSION_MAX_AGE_SECONDS,
  createSpotifyOwnerSession,
  verifySpotifyOwnerSession,
} from '@/lib/spotify'

function setOwnerSessionCookie(response: NextResponse, session: string): NextResponse {
  response.cookies.set(SPOTIFY_OWNER_SESSION_COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SPOTIFY_OWNER_SESSION_MAX_AGE_SECONDS,
  })
  return response
}

export async function GET(request: NextRequest) {
  const connectedSession = request.cookies.get(SPOTIFY_OWNER_SESSION_COOKIE)?.value
  const connected = verifySpotifyOwnerSession(connectedSession)
  const response = NextResponse.json(
    { connected },
    { headers: { 'Cache-Control': 'no-store' } },
  )

  const ownerUserId = process.env.SPOTIFY_OWNER_USER_ID
  if (connected && ownerUserId) {
    setOwnerSessionCookie(response, createSpotifyOwnerSession(ownerUserId))
  }
  return response
}

/**
 * Same-origin handoff: the OAuth callback cannot always persist an httpOnly cookie
 * across the cross-site Spotify redirect, so the admin page posts the signed session here.
 */
export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid session handoff.' }, { status: 400 })
  }

  const session =
    typeof body === 'object' &&
    body !== null &&
    'session' in body &&
    typeof (body as { session: unknown }).session === 'string'
      ? (body as { session: string }).session
      : undefined

  if (!session || !verifySpotifyOwnerSession(session)) {
    return NextResponse.json({ error: 'Session handoff expired or invalid.' }, { status: 401 })
  }

  return setOwnerSessionCookie(NextResponse.json({ ok: true }), session)
}
