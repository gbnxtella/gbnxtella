import 'server-only'

import { supabaseBrowser, supabaseServer } from '@/lib/supabase'
import { getValidAccessToken } from '@/lib/spotify'
import type { MusicSettings, SpotifyItemType, SpotifyTrack } from '@/types'

const MUSIC_COLUMNS =
  'id, playlist_name, description, spotify_playlist_id, spotify_playlist_uri, spotify_item_type, spotify_item_id, is_active, is_enabled, is_default, display_order, created_at, updated_at'

function isPlaceholder(value: string | undefined): boolean {
  return !value || /^(?:your-|placeholder)/i.test(value.trim())
}

function hasSupabaseUrl(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  return Boolean(url && !/(?:placeholder|your-project)/i.test(url))
}

function publicMusicClient() {
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!hasSupabaseUrl() || isPlaceholder(anonKey)) {
    throw new Error('Supabase public configuration is missing.')
  }
  return supabaseBrowser()
}

function adminMusicClient() {
  if (!hasSupabaseUrl()) {
    throw new Error('Supabase public configuration is missing.')
  }
  if (isPlaceholder(process.env.SUPABASE_SERVICE_ROLE_KEY)) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for owner playlist management.')
  }
  return supabaseServer()
}

function throwMusicError(action: string, message: string): never {
  console.error(`Unable to ${action}: ${message}`)
  throw new Error(`Unable to ${action}.`)
}

export async function getEnabledMusicSettings(): Promise<MusicSettings[]> {
  const { data, error } = await publicMusicClient()
    .from('music_settings')
    .select(MUSIC_COLUMNS)
    .eq('is_enabled', true)
    .order('display_order', { ascending: true })

  if (error) throwMusicError('load enabled playlists', error.message)
  return data ?? []
}

export async function getActiveMusicSettings(): Promise<MusicSettings | null> {
  const playlists = await getEnabledMusicSettings()
  return playlists.find((playlist) => playlist.is_active)
    ?? playlists.find((playlist) => playlist.is_default)
    ?? null
}

export async function getAllMusicSettings(): Promise<MusicSettings[]> {
  const { data, error } = await adminMusicClient()
    .from('music_settings')
    .select(MUSIC_COLUMNS)
    .order('display_order', { ascending: true })

  if (error) throwMusicError('load playlist settings', error.message)
  return data ?? []
}

export async function createMusicSettings(
  settings: Omit<MusicSettings, 'id' | 'created_at' | 'updated_at'>
): Promise<MusicSettings> {
  const client = adminMusicClient()
  if (settings.spotify_item_type && settings.spotify_item_id) {
    const { data: existing, error: existingError } = await client
      .from('music_settings')
      .select('id')
      .eq('spotify_item_type', settings.spotify_item_type)
      .eq('spotify_item_id', settings.spotify_item_id)
      .maybeSingle()

    if (existingError) throwMusicError('check for duplicate Spotify content', existingError.message)
    if (existing) throw new Error('This Spotify item is already in the site music list.')
  } else if (settings.spotify_playlist_id) {
    const { data: existing, error: existingError } = await client
      .from('music_settings')
      .select('id')
      .eq('spotify_playlist_id', settings.spotify_playlist_id)
      .maybeSingle()

    if (existingError) throwMusicError('check for duplicate playlist', existingError.message)
    if (existing) throw new Error('This Spotify item is already in the site music list.')
  }

  const { data, error } = await client
    .from('music_settings')
    .insert(settings)
    .select(MUSIC_COLUMNS)
    .single()

  if (error?.code === '23505') {
    throw new Error('This Spotify item is already in the site music list.')
  }
  if (error || !data) throwMusicError('add playlist settings', error?.message ?? 'No row returned')
  return data
}

export async function updateMusicSettings(
  id: string,
  updates: Partial<Omit<MusicSettings, 'id' | 'created_at' | 'updated_at'>>
): Promise<MusicSettings> {
  const { data, error } = await adminMusicClient()
    .from('music_settings')
    .update(updates)
    .eq('id', id)
    .select(MUSIC_COLUMNS)
    .single()

  if (error || !data) throwMusicError('update playlist settings', error?.message ?? 'No row returned')
  return data
}

export async function deleteMusicSettings(id: string): Promise<void> {
  const { data, error } = await adminMusicClient()
    .from('music_settings')
    .delete()
    .eq('id', id)
    .select('id')
    .single()

  if (error || !data) throwMusicError('remove playlist settings', error?.message ?? 'No row returned')
}

export async function setActiveMusicPlaylist(id: string): Promise<void> {
  const { error } = await adminMusicClient().rpc('set_active_music_playlist', {
    p_playlist_id: id,
  })

  if (error) throwMusicError('set the active playlist', error.message)
}

export async function setDefaultMusicPlaylist(id: string): Promise<void> {
  const { error } = await adminMusicClient().rpc('set_default_music_playlist', {
    p_playlist_id: id,
  })

  if (error) throwMusicError('set the default playlist', error.message)
}

export async function getRandomTrackFromMusicItem(
  itemType: SpotifyItemType | null,
  itemId: string | null,
  excludedTrackIds: string[] = [],
  randomSelection = true
): Promise<SpotifyTrack | null> {
  if (!itemId) return null
  if (itemType === 'playlist' || itemType === null) {
    return getRandomTrackFromPlaylist(itemId, excludedTrackIds, randomSelection)
  }

  try {
    const accessToken = await getValidAccessToken()
    const response = await fetch(`https://api.spotify.com/v1/${itemType === 'show' ? 'shows' : itemType === 'episode' ? 'episodes' : itemType === 'album' ? 'albums' : 'tracks'}/${itemId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!response.ok) return null
    const data: unknown = await response.json()
    if (!isRecord(data)) return null

    if (itemType === 'track') {
      return parseSpotifyTrack(data)
    }

    if (itemType === 'album') {
      const tracks = isRecord(data.tracks) && Array.isArray(data.tracks.items)
        ? data.tracks.items.filter(isRecord).filter((track) => typeof track.id === 'string')
        : []
      const track = selectRandomRecord(tracks, excludedTrackIds, randomSelection)
      if (!track) return null
      return parseSpotifyTrack(track)
    }

    if (itemType === 'show') {
      const episodes = isRecord(data.episodes) && Array.isArray(data.episodes.items)
        ? data.episodes.items.filter(isRecord).filter((episode) => typeof episode.id === 'string')
        : []
      const episode = selectRandomRecord(episodes, excludedTrackIds, randomSelection)
      if (!episode) return null
      return {
        name: typeof episode.name === 'string' ? episode.name : 'Untitled episode',
        artist: typeof data.name === 'string' ? data.name : 'Spotify Show',
        album: typeof data.name === 'string' ? data.name : 'Unknown Show',
        duration_ms: typeof episode.duration_ms === 'number' ? episode.duration_ms : 0,
        spotify_id: episode.id as string,
        image_url: null,
        external_urls: typeof episode.external_urls === 'object' && isRecord(episode.external_urls)
          && typeof episode.external_urls.spotify === 'string'
          ? { spotify: episode.external_urls.spotify }
          : { spotify: `https://open.spotify.com/episode/${encodeURIComponent(episode.id as string)}` },
      }
    }

    return parseEpisodeTrack(data)
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseSpotifyTrack(value: Record<string, unknown>): SpotifyTrack | null {
  if (
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    !Array.isArray(value.artists) ||
    typeof value.duration_ms !== 'number'
  ) return null
  const artist = value.artists.find(isRecord)
  const album = isRecord(value.album) ? value.album.name : null
  const albumImages = isRecord(value.album) && Array.isArray(value.album.images)
    ? value.album.images.filter(isRecord)
    : []
  const imageUrl = albumImages.find((image) => typeof image.url === 'string')?.url
  const urls = isRecord(value.external_urls) ? value.external_urls.spotify : null
  return {
    name: value.name,
    artist: isRecord(artist) && typeof artist.name === 'string' ? artist.name : 'Unknown Artist',
    album: typeof album === 'string' ? album : 'Unknown Album',
    duration_ms: value.duration_ms,
    spotify_id: value.id,
    image_url: typeof imageUrl === 'string' ? imageUrl : null,
    external_urls: { spotify: typeof urls === 'string' ? urls : `https://open.spotify.com/track/${encodeURIComponent(value.id)}` },
  }
}

function parseEpisodeTrack(value: Record<string, unknown>): SpotifyTrack | null {
  if (typeof value.id !== 'string' || typeof value.name !== 'string') return null
  const urls = isRecord(value.external_urls) ? value.external_urls.spotify : null
  const show = isRecord(value.show) ? value.show.name : null
  const showImages = isRecord(value.show) && Array.isArray(value.show.images)
    ? value.show.images.filter(isRecord)
    : []
  const imageUrl = showImages.find((image) => typeof image.url === 'string')?.url
  return {
    name: value.name,
    artist: typeof show === 'string' ? show : 'Spotify Podcast',
    album: typeof show === 'string' ? show : 'Unknown Show',
    duration_ms: typeof value.duration_ms === 'number' ? value.duration_ms : 0,
    spotify_id: value.id,
    image_url: typeof imageUrl === 'string' ? imageUrl : null,
    external_urls: { spotify: typeof urls === 'string' ? urls : `https://open.spotify.com/episode/${encodeURIComponent(value.id)}` },
  }
}

function selectRandomRecord(
  records: Record<string, unknown>[],
  excludedTrackIds: string[],
  randomSelection = true
): Record<string, unknown> | null {
  const eligible = records.filter((record) =>
    typeof record.id === 'string' && !excludedTrackIds.includes(record.id)
  )
  const candidates = eligible.length > 0 ? eligible : records
  if (candidates.length === 0) return null
  return randomSelection
    ? candidates[Math.floor(Math.random() * candidates.length)]
    : candidates[0]
}

export async function getRandomTrackFromPlaylist(
  playlistId: string,
  excludedTrackIds: string[] = [],
  randomSelection = true
): Promise<SpotifyTrack | null> {
  try {
    const accessToken = await getValidAccessToken()

    const response = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}/items?limit=50`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store'
    })

    if (response.ok) {
      const data: unknown = await response.json()
      if (isRecord(data)) {
        const total = typeof data.total === 'number' ? data.total : 0
        const firstPageTracks = getPlaylistTracks(data)
        const pageCount = Math.ceil(total / 50)

        if (firstPageTracks.length > 0) {
          if (randomSelection && pageCount > 1) {
            for (let attempt = 0; attempt < 5; attempt += 1) {
              const randomIndex = Math.floor(Math.random() * total)
              const offset = Math.floor(randomIndex / 50) * 50
              const pageTracks = offset === 0
                ? firstPageTracks
                : await fetchPlaylistTrackPage(playlistId, accessToken, offset)
              const eligibleTracks = pageTracks.filter((track) =>
                !excludedTrackIds.includes(track.id as string)
              )
              if (eligibleTracks.length > 0) {
                return parseSpotifyTrack(
                  eligibleTracks[Math.floor(Math.random() * eligibleTracks.length)]
                )
              }
            }
          }

          const eligibleFirstPageTracks = firstPageTracks.filter((track) =>
            !excludedTrackIds.includes(track.id as string)
          )
          const candidates = eligibleFirstPageTracks.length > 0
            ? eligibleFirstPageTracks
            : firstPageTracks
          const picked = randomSelection
            ? candidates[Math.floor(Math.random() * candidates.length)]
            : candidates[0]
          return parseSpotifyTrack(picked)
        }
      }
    }
  } catch {
    // The public embed remains available when owner-token playlist access is restricted.
  }

  return getRandomTrackFromEmbeddedPlaylist(playlistId, excludedTrackIds, randomSelection)
}

function getPlaylistTracks(data: Record<string, unknown>): Record<string, unknown>[] {
  if (!Array.isArray(data.items)) return []
  return data.items
    .filter(isRecord)
    .map((entry) => isRecord(entry.item) ? entry.item : isRecord(entry.track) ? entry.track : null)
    .filter(isRecord)
    .filter((track) =>
      typeof track.id === 'string' &&
      typeof track.name === 'string' &&
      Array.isArray(track.artists) &&
      isRecord(track.artists[0]) &&
      typeof track.artists[0].name === 'string'
    )
}

async function fetchPlaylistTrackPage(
  playlistId: string,
  accessToken: string,
  offset: number
): Promise<Record<string, unknown>[]> {
  const response = await fetch(
    `https://api.spotify.com/v1/playlists/${playlistId}/items?limit=50&offset=${offset}`,
    { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' }
  )
  if (!response.ok) return []
  const data: unknown = await response.json()
  return isRecord(data) ? getPlaylistTracks(data) : []
}

async function getRandomTrackFromEmbeddedPlaylist(
  playlistId: string,
  excludedTrackIds: string[],
  randomSelection: boolean
): Promise<SpotifyTrack | null> {
  try {
    const response = await fetch(
      `https://open.spotify.com/embed/playlist/${encodeURIComponent(playlistId)}`,
      { cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0' } }
    )
    if (!response.ok) return null

    const html = await response.text()
    const trackListMarker = '"trackList":'
    const markerIndex = html.indexOf(trackListMarker)
    if (markerIndex < 0) return null

    const arrayStart = html.indexOf('[', markerIndex + trackListMarker.length)
    if (arrayStart < 0) return null

    let depth = 0
    let inString = false
    let escaped = false
    let arrayEnd = -1
    for (let index = arrayStart; index < html.length; index += 1) {
      const character = html[index]
      if (inString) {
        if (escaped) escaped = false
        else if (character === '\\') escaped = true
        else if (character === '"') inString = false
        continue
      }
      if (character === '"') {
        inString = true
      } else if (character === '[') {
        depth += 1
      } else if (character === ']') {
        depth -= 1
        if (depth === 0) {
          arrayEnd = index
          break
        }
      }
    }
    if (arrayEnd < 0) return null

    const tracks: unknown = JSON.parse(html.slice(arrayStart, arrayEnd + 1))
    if (!Array.isArray(tracks)) return null

    const usableTracks = tracks.filter(isRecord).filter((track) =>
      typeof track.uri === 'string' &&
      /^spotify:track:[A-Za-z0-9]+$/.test(track.uri) &&
      typeof track.title === 'string'
    )
    const eligibleTracks = usableTracks.filter((track) =>
      !excludedTrackIds.includes((track.uri as string).slice('spotify:track:'.length))
    )
    const candidates = eligibleTracks.length > 0 ? eligibleTracks : usableTracks
    if (candidates.length === 0) return null

    const picked = randomSelection
      ? candidates[Math.floor(Math.random() * candidates.length)]
      : candidates[0]
    const spotifyId = (picked.uri as string).slice('spotify:track:'.length)
    const accessToken = await getValidAccessToken()
    const detailsResponse = await fetch(
      `https://api.spotify.com/v1/tracks/${encodeURIComponent(spotifyId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store' }
    )
    const details: unknown = detailsResponse.ok ? await detailsResponse.json() : null
    const detailTrack = isRecord(details) ? parseSpotifyTrack(details) : null
    return {
      name: detailTrack?.name ?? picked.title as string,
      artist: detailTrack?.artist ?? (typeof picked.subtitle === 'string' ? picked.subtitle : 'Spotify'),
      album: detailTrack?.album ?? 'Spotify Playlist',
      duration_ms: detailTrack?.duration_ms ?? (typeof picked.duration === 'number' ? picked.duration : 0),
      spotify_id: spotifyId,
      image_url: detailTrack?.image_url ?? null,
      external_urls: {
        spotify: detailTrack?.external_urls.spotify ?? `https://open.spotify.com/track/${encodeURIComponent(spotifyId)}`
      }
    }
  } catch {
    return null
  }
}
