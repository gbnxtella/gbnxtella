import type { SpotifyItemType } from '@/types'

const itemTypes = new Set<string>([
  'playlist',
  'album',
  'track',
  'show',
  'episode',
])
const spotifyIdPattern = /^[A-Za-z0-9]{22}$/

function isSpotifyItemType(value: string): value is SpotifyItemType {
  return itemTypes.has(value)
}

export interface ParsedSpotifyItem {
  type: SpotifyItemType
  id: string
  uri: string
  openUrl: string
  embedUrl: string
}

export function parseSpotifyItem(input: string): ParsedSpotifyItem | null {
  const value = input.trim()
  let type: string
  let id: string

  if (value.startsWith('spotify:')) {
    const parts = value.split(':')
    if (parts.length !== 3) return null
    type = parts[1]
    id = parts[2]
  } else {
    let url: URL
    try {
      url = new URL(value)
    } catch {
      return null
    }

    if (url.protocol !== 'https:' || url.hostname !== 'open.spotify.com' || url.username || url.password) {
      return null
    }

    const parts = url.pathname.split('/').filter(Boolean)
    if (parts[0] === 'embed') parts.shift()
    if (parts[0]?.startsWith('intl-')) parts.shift()
    if (parts.length !== 2) return null
    type = parts[0]
    id = parts[1]
  }

  if (!isSpotifyItemType(type) || !spotifyIdPattern.test(id)) return null

  return {
    type,
    id,
    uri: `spotify:${type}:${id}`,
    openUrl: `https://open.spotify.com/${type}/${id}`,
    embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator&theme=0`,
  }
}
