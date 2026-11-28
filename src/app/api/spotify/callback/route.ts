import { NextRequest, NextResponse } from 'next/server'
import {
  SPOTIFY_OAUTH_STATE_COOKIE,
  SPOTIFY_OWNER_SESSION_COOKIE,
  SPOTIFY_OWNER_SESSION_MAX_AGE_SECONDS,
  SpotifyAuthenticationError,
  SpotifyConfigurationError,
  SpotifyDatabaseSchemaError,
  SpotifyApiError,
  createSpotifyOwnerSession,
  exchangeSpotifyAuthorizationCode,
  spotifyOAuthStateMatches,
} from '@/lib/spotify'

function redirectToAdmin(
  request: NextRequest,
  result?: { error?: string; connected?: boolean; session?: string }
) {
  const destination = new URL('/admin/music', request.url)
  if (result?.error) destination.searchParams.set('error', result.error)
  if (result?.connected) destination.searchParams.set('connected', '1')
  // Pass signed session in the URL so the admin page can set the httpOnly cookie same-origin.
  if (result?.session) destination.searchParams.set('handoff', result.session)

  const response = NextResponse.redirect(destination)
  response.cookies.set(SPOTIFY_OAUTH_STATE_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
  return response
}

export async function GET(request: NextRequest) {
  const receivedState = request.nextUrl.searchParams.get('state') ?? undefined
  const expectedState = request.cookies.get(SPOTIFY_OAUTH_STATE_COOKIE)?.value

  if (request.nextUrl.searchParams.has('error')) {
    return redirectToAdmin(request, { error: 'cancelled' })
  }

  if (!spotifyOAuthStateMatches(expectedState, receivedState)) {
    return redirectToAdmin(request, { error: 'state' })
  }

  const code = request.nextUrl.searchParams.get('code')
  if (!code) return redirectToAdmin(request, { error: 'callback' })

  try {
    const ownerUserId = await exchangeSpotifyAuthorizationCode(code)
    const session = createSpotifyOwnerSession(ownerUserId)
    const response = redirectToAdmin(request, { connected: true, session })
    // Best-effort cookie on the redirect; handoff is the reliable path.
    response.cookies.set(SPOTIFY_OWNER_SESSION_COOKIE, session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SPOTIFY_OWNER_SESSION_MAX_AGE_SECONDS,
    })
    return response
  } catch (error) {
    if (error instanceof SpotifyDatabaseSchemaError) {
      return redirectToAdmin(request, { error: 'schema' })
    }
    if (error instanceof SpotifyConfigurationError) {
      return redirectToAdmin(request, { error: 'setup' })
    }
    if (error instanceof SpotifyAuthenticationError) {
      return redirectToAdmin(request, { error: 'owner' })
    }
    if (error instanceof SpotifyApiError) {
      console.error(`Spotify callback failed with status ${error.status}: ${error.message}`)
      return redirectToAdmin(request, { error: 'spotify' })
    }

    console.error('Spotify callback failed:', error)
    return redirectToAdmin(request, { error: 'callback' })
  }
}
