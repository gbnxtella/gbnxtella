import { NextResponse } from 'next/server'
import { parseSpotifyItem } from '@/lib/spotify-content'
import { getEnabledMusicSettings } from '@/services/music'

export async function GET() {
  try {
    const playlists = await getEnabledMusicSettings()
    return NextResponse.json({
      playlists: playlists.flatMap((playlist) => {
        const type = playlist.spotify_item_type
        const itemId = playlist.spotify_item_id
        if (!type || !itemId) return []
        const parsedItem = parseSpotifyItem(`spotify:${type}:${itemId}`)
        if (!parsedItem) return []
        return [{
          id: playlist.id,
          name: playlist.playlist_name,
          description: playlist.description,
          spotifyItemType: parsedItem.type,
          spotifyItemId: parsedItem.id,
          spotifyUri: parsedItem.uri,
          spotifyUrl: parsedItem.openUrl,
          spotifyEmbedUrl: parsedItem.embedUrl,
          isActive: playlist.is_active,
          isDefault: playlist.is_default,
          displayOrder: playlist.display_order,
        }]
      }),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const status = message.includes('configuration') ? 503 : 500
    console.error('Unable to load public music configuration:', message)
    return NextResponse.json(
      { error: status === 503 ? 'Music is not configured yet.' : 'Music configuration could not be loaded.' },
      { status }
    )
  }
}
