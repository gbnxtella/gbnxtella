import { NextRequest, NextResponse } from 'next/server'
import { getEnabledMusicSettings, getRandomTrackFromMusicItem } from '@/services/music'
import { parseSpotifyItem } from '@/lib/spotify-content'
import { getOwnerSettings } from '@/services/settings'

export async function GET(request: NextRequest) {
  try {
    const ownerSettings = await getOwnerSettings()
    if (!ownerSettings.enable_music) {
      return NextResponse.json({ error: 'Music is disabled.' }, { status: 404 })
    }

    const settings = await getEnabledMusicSettings()

    if (settings.length === 0) {
      return NextResponse.json({ error: 'No enabled playlists.' }, { status: 404 })
    }

    // Pick a playlist: active first, then default, then first available
    const playlist = settings.find(s => s.is_active)
      ?? settings.find(s => s.is_default)
      ?? settings[0]

    if (!playlist.spotify_item_type || !playlist.spotify_item_id) {
      return NextResponse.json({ error: 'The selected Spotify item is incomplete.' }, { status: 503 })
    }

    const playlistItem = parseSpotifyItem(
      `spotify:${playlist.spotify_item_type}:${playlist.spotify_item_id}`
    )
    if (!playlistItem) {
      return NextResponse.json({ error: 'The selected Spotify item is invalid.' }, { status: 503 })
    }

    const canPlayAsContext =
      playlist.spotify_item_type === 'playlist' ||
      playlist.spotify_item_type === 'album'
    const playlistUri = canPlayAsContext ? playlistItem.uri : null
    const randomSelection =
      ownerSettings.random_selection_enabled &&
      request.nextUrl.searchParams.get('random') !== 'false'
    const excludedTrackIds = (request.nextUrl.searchParams.get('exclude') ?? '')
      .split(',')
      .filter((id) => /^[A-Za-z0-9]{22}$/.test(id))
      .slice(0, 20)
    const track = await getRandomTrackFromMusicItem(
      playlist.spotify_item_type,
      playlist.spotify_item_id,
      excludedTrackIds,
      randomSelection
    )

    if (!track && !playlistUri) {
      return NextResponse.json({ error: 'Could not retrieve a random track.' }, { status: 503 })
    }

    return NextResponse.json({
      track,
      playlist_url: playlistItem.openUrl,
      playlist_uri: playlistUri,
      playback_mode: playlistUri ? 'context' : 'track',
    })
  } catch (error) {
    console.error('Unable to fetch random track:', error)
    return NextResponse.json({ error: 'Music feature could not be retrieved.' }, { status: 500 })
  }
}