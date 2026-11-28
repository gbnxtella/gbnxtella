import { NextRequest, NextResponse } from 'next/server'
import {
  SPOTIFY_OWNER_SESSION_COOKIE,
  verifySpotifyOwnerSession,
} from '@/lib/spotify'
import { getOwnerSettings } from '@/services/settings'

export async function GET(request: NextRequest) {
  if (!verifySpotifyOwnerSession(request.cookies.get(SPOTIFY_OWNER_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Connect the configured Spotify owner account.' }, { status: 401 })
  }

  try {
    const settings = await getOwnerSettings()
    return NextResponse.json(settings)
  } catch (error) {
    console.error('Unable to fetch owner settings:', error)
    return NextResponse.json({ error: 'Settings could not be loaded.' }, { status: 500 })
  }
}