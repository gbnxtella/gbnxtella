import { NextRequest, NextResponse } from 'next/server'
import {
  SPOTIFY_OWNER_SESSION_COOKIE,
  SpotifyApiError,
  SpotifyAuthenticationError,
  SpotifyConfigurationError,
  getSpotifyOwnerPlaylists,
  verifySpotifyOwnerSession,
} from '@/lib/spotify'

export async function GET(request: NextRequest) {
  if (!verifySpotifyOwnerSession(request.cookies.get(SPOTIFY_OWNER_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Connect the configured Spotify owner account.' }, { status: 401 })
  }

  try {
    return NextResponse.json({ playlists: await getSpotifyOwnerPlaylists() })
  } catch (error) {
    if (error instanceof SpotifyConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    if (error instanceof SpotifyAuthenticationError) {
      return NextResponse.json({ error: error.message }, { status: 401 })
    }
    if (error instanceof SpotifyApiError) {
      const status = error.status === 429 ? 429 : error.status === 403 ? 403 : 502
      const message = error.status === 403
        ? 'Spotify rejected playlist access. Check that the owner account is allowlisted and playlist access is enabled.'
        : error.message
      return NextResponse.json({ error: message }, { status })
    }

    console.error('Unable to load Spotify playlists:', error)
    return NextResponse.json({ error: 'Spotify playlists could not be loaded.' }, { status: 500 })
  }
}
