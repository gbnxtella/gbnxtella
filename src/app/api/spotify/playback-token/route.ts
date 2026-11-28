import { NextRequest, NextResponse } from 'next/server'
import {
  SPOTIFY_OWNER_SESSION_COOKIE,
  SpotifyApiError,
  SpotifyAuthenticationError,
  SpotifyConfigurationError,
  SpotifyScopeError,
  getSpotifyPlaybackToken,
  verifySpotifyOwnerSession,
} from '@/lib/spotify'

export async function GET(request: NextRequest) {
  if (!verifySpotifyOwnerSession(request.cookies.get(SPOTIFY_OWNER_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Connect the configured Spotify owner account.' }, { status: 401 })
  }

  try {
    return NextResponse.json(await getSpotifyPlaybackToken(), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    if (error instanceof SpotifyScopeError) {
      return NextResponse.json({ error: error.message }, { status: 403 })
    }
    if (error instanceof SpotifyAuthenticationError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    if (error instanceof SpotifyConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    if (error instanceof SpotifyApiError) {
      return NextResponse.json({ error: 'Spotify is temporarily unavailable.' }, { status: 503 })
    }

    console.error('Unable to load Spotify playback token:', error)
    return NextResponse.json({ error: 'Spotify playback authorization is unavailable.' }, { status: 503 })
  }
}
