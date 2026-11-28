import { randomBytes } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import {
  SPOTIFY_OAUTH_STATE_COOKIE,
  SpotifyConfigurationError,
  createSpotifyAuthorizationUrl,
} from '@/lib/spotify'

export async function GET(request: NextRequest) {
  try {
    const configuredRedirectUri = process.env.SPOTIFY_REDIRECT_URI
    if (configuredRedirectUri) {
      try {
        const redirectUri = new URL(configuredRedirectUri)
        const callbackOrigin = redirectUri.origin
        const requestHost = request.headers.get('host')
        const requestOrigin = requestHost
          ? `${request.nextUrl.protocol}//${requestHost}`
          : request.nextUrl.origin

        if (
          callbackOrigin !== requestOrigin &&
          (redirectUri.protocol === 'http:' || redirectUri.protocol === 'https:')
        ) {
          const alignedUrl = new URL('/api/spotify/authorize', callbackOrigin)
          return NextResponse.redirect(alignedUrl)
        }
      } catch {
        // createSpotifyAuthorizationUrl reports malformed callback configuration below.
      }
    }

    const state = randomBytes(32).toString('base64url')
    const response = NextResponse.redirect(createSpotifyAuthorizationUrl(state))
    response.cookies.set(SPOTIFY_OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 600,
    })
    return response
  } catch (error) {
    if (error instanceof SpotifyConfigurationError) {
      const destination = new URL('/admin/music', request.url)
      destination.searchParams.set('error', 'setup')
      return NextResponse.redirect(destination)
    }

    console.error('Unable to start Spotify authorization:', error)
    return NextResponse.json({ error: 'Spotify authorization could not be started.' }, { status: 500 })
  }
}
