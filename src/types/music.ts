export interface MusicSettings {
  id: string
  playlist_name: string
  description: string | null
  spotify_playlist_id: string | null
  spotify_playlist_uri: string | null
  spotify_item_type: SpotifyItemType | null
  spotify_item_id: string | null
  is_active: boolean
  is_enabled: boolean
  is_default: boolean
  display_order: number
  created_at: string
  updated_at: string
}

export type SpotifyItemType = 'playlist' | 'album' | 'track' | 'show' | 'episode'

export interface SpotifyTrack {
  name: string
  artist: string
  album: string
  duration_ms: number
  spotify_id: string
  image_url: string | null
  external_urls: {
    spotify: string
  }
}

export interface SpotifyPlaylist {
  id: string
  name: string
  description: string | null
  images: Array<{
    url: string
    height: number
    width: number
  }>
  external_urls: {
    spotify: string
  }
  tracks: {
    total: number
  }
}

export type MusicPlayerStatus = 'playing' | 'paused' | 'buffering' | 'error'