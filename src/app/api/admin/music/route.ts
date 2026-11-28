import { NextRequest, NextResponse } from 'next/server'
import {
  SPOTIFY_OWNER_SESSION_COOKIE,
  SpotifyApiError,
  SpotifyAuthenticationError,
  SpotifyConfigurationError,
  getSpotifyOwnerPlaylists,
  verifySpotifyOwnerSession,
} from '@/lib/spotify'
import {
  createMusicSettings,
  deleteMusicSettings,
  getAllMusicSettings,
  setActiveMusicPlaylist,
  setDefaultMusicPlaylist,
  updateMusicSettings,
} from '@/services/music'
import { parseSpotifyItem } from '@/lib/spotify-content'

const uuidPattern = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
const spotifyPlaylistIdPattern = /^[A-Za-z0-9]{22}$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isOwner(request: NextRequest): boolean {
  return verifySpotifyOwnerSession(request.cookies.get(SPOTIFY_OWNER_SESSION_COOKIE)?.value)
}

function errorResponse(error: unknown) {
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
    return NextResponse.json(
      { error: message },
      { status }
    )
  }
  if (
    error instanceof Error &&
    (error.message.includes('SUPABASE_SERVICE_ROLE_KEY') ||
      error.message.includes('Supabase public configuration'))
  ) {
    return NextResponse.json({ error: error.message }, { status: 503 })
  }
  if (error instanceof Error && (
    error.message.includes('already in the site playlist list') ||
    error.message.includes('already in the site music list')
  )) {
    return NextResponse.json({ error: error.message }, { status: 409 })
  }

  console.error('Owner music request failed:', error)
  return NextResponse.json({ error: 'Playlist settings could not be updated.' }, { status: 500 })
}

export async function GET() {
  try {
    return NextResponse.json({ playlists: await getAllMusicSettings() })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  try {
    if (isRecord(body) && typeof body.spotifyLink === 'string') {
      const parsedItem = parseSpotifyItem(body.spotifyLink)
      if (!parsedItem) {
        return NextResponse.json(
          { error: 'Enter a valid Spotify playlist, album, track, show, or episode link.' },
          { status: 400 }
        )
      }
      if (
        typeof body.name !== 'string' ||
        !body.name.trim() ||
        body.name.trim().length > 120
      ) {
        return NextResponse.json({ error: 'A display name of 1–120 characters is required.' }, { status: 400 })
      }
      if (
        body.description !== undefined &&
        body.description !== null &&
        (typeof body.description !== 'string' || body.description.length > 500)
      ) {
        return NextResponse.json({ error: 'Descriptions must be 500 characters or fewer.' }, { status: 400 })
      }

      const currentItems = await getAllMusicSettings()
      const order = currentItems.reduce((maximum, item) => Math.max(maximum, item.display_order), -1) + 1
      const created = await createMusicSettings({
        playlist_name: body.name.trim(),
        description: typeof body.description === 'string' ? body.description.trim() || null : null,
        spotify_playlist_id: parsedItem.type === 'playlist' ? parsedItem.id : null,
        spotify_playlist_uri: parsedItem.uri,
        spotify_item_type: parsedItem.type,
        spotify_item_id: parsedItem.id,
        is_active: false,
        is_enabled: true,
        is_default: false,
        display_order: order,
      })
      const hasEnabledItem = currentItems.some((item) => item.is_enabled)
      if (!hasEnabledItem) {
        await setActiveMusicPlaylist(created.id)
        await setDefaultMusicPlaylist(created.id)
        return NextResponse.json({
          item: { ...created, is_active: true, is_default: true },
        }, { status: 201 })
      }
      return NextResponse.json({ item: created }, { status: 201 })
    }

    if (
      !isRecord(body) ||
      typeof body.spotifyPlaylistId !== 'string' ||
      !spotifyPlaylistIdPattern.test(body.spotifyPlaylistId)
    ) {
      return NextResponse.json(
        { error: 'Choose a Spotify playlist or provide a valid Spotify link.' },
        { status: 400 }
      )
    }

    if (!isOwner(request)) {
      return NextResponse.json(
        { error: 'Connect Spotify only to browse playlists from the owner library.' },
        { status: 401 }
      )
    }

    const spotifyPlaylist = (await getSpotifyOwnerPlaylists())
      .find((playlist) => playlist.id === body.spotifyPlaylistId)
    if (!spotifyPlaylist) {
      return NextResponse.json(
        { error: 'Choose a playlist available to the configured Spotify owner account.' },
        { status: 400 }
      )
    }

    const currentPlaylists = await getAllMusicSettings()
    const order = currentPlaylists.reduce(
      (maximum, playlist) => Math.max(maximum, playlist.display_order),
      -1
    ) + 1
    const created = await createMusicSettings({
      playlist_name: spotifyPlaylist.name,
      description: spotifyPlaylist.description,
      spotify_playlist_id: spotifyPlaylist.id,
      spotify_playlist_uri: `spotify:playlist:${spotifyPlaylist.id}`,
      spotify_item_type: 'playlist',
      spotify_item_id: spotifyPlaylist.id,
      is_active: false,
      is_enabled: true,
      is_default: false,
      display_order: order,
    })
    const hasEnabledPlaylist = currentPlaylists.some((playlist) => playlist.is_enabled)
    if (!hasEnabledPlaylist) {
      await setActiveMusicPlaylist(created.id)
      await setDefaultMusicPlaylist(created.id)
      return NextResponse.json({
        playlist: { ...created, is_active: true, is_default: true },
      }, { status: 201 })
    }

    return NextResponse.json({ playlist: created }, { status: 201 })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function PATCH(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (!isRecord(body) || typeof body.id !== 'string' || !uuidPattern.test(body.id)) {
    return NextResponse.json({ error: 'A valid playlist setting ID is required.' }, { status: 400 })
  }

  const allowedFields = new Set([
    'id',
    'playlist_name',
    'description',
    'display_order',
    'is_active',
    'is_enabled',
    'is_default',
  ])
  if (Object.keys(body).some((key) => !allowedFields.has(key))) {
    return NextResponse.json({ error: 'The update contains unsupported fields.' }, { status: 400 })
  }

  const updates: {
    playlist_name?: string
    description?: string | null
    display_order?: number
    is_active?: boolean
    is_enabled?: boolean
    is_default?: boolean
  } = {}

  if ('playlist_name' in body) {
    if (typeof body.playlist_name !== 'string' || !body.playlist_name.trim() || body.playlist_name.trim().length > 120) {
      return NextResponse.json({ error: 'Display names must contain 1–120 characters.' }, { status: 400 })
    }
    updates.playlist_name = body.playlist_name.trim()
  }
  if ('display_order' in body) {
    if (
      typeof body.display_order !== 'number' ||
      !Number.isInteger(body.display_order) ||
      body.display_order < 0
    ) {
      return NextResponse.json({ error: 'Display order must be a non-negative whole number.' }, { status: 400 })
    }
    updates.display_order = body.display_order
  }
  if ('description' in body) {
    if (body.description !== null && typeof body.description !== 'string') {
      return NextResponse.json({ error: 'Description must be text.' }, { status: 400 })
    }
    if (typeof body.description === 'string' && body.description.length > 500) {
      return NextResponse.json({ error: 'Descriptions must be 500 characters or fewer.' }, { status: 400 })
    }
    updates.description = typeof body.description === 'string' ? body.description.trim() || null : null
  }
  for (const field of ['is_active', 'is_enabled', 'is_default'] as const) {
    if (field in body && typeof body[field] !== 'boolean') {
      return NextResponse.json({ error: `${field} must be true or false.` }, { status: 400 })
    }
  }
  if (body.is_enabled === false && (body.is_active === true || body.is_default === true)) {
    return NextResponse.json(
      { error: 'A disabled playlist cannot be active or default.' },
      { status: 400 }
    )
  }

  try {
    if (body.is_enabled === true) {
      await updateMusicSettings(body.id, { is_enabled: true })
    }

    if (body.is_enabled === false) {
      updates.is_enabled = false
      updates.is_active = false
      updates.is_default = false
    } else if (body.is_enabled === true) {
      updates.is_enabled = true
    }
    if (body.is_active === true) await setActiveMusicPlaylist(body.id)
    else if (body.is_active === false) updates.is_active = false
    if (body.is_default === true) await setDefaultMusicPlaylist(body.id)
    else if (body.is_default === false) updates.is_default = false

    const playlist = Object.keys(updates).length
      ? await updateMusicSettings(body.id, updates)
      : (await getAllMusicSettings()).find((item) => item.id === body.id)

    if (!playlist) {
      return NextResponse.json({ error: 'Playlist setting was not found.' }, { status: 404 })
    }
    return NextResponse.json({ playlist })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function DELETE(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (!isRecord(body) || typeof body.id !== 'string' || !uuidPattern.test(body.id)) {
    return NextResponse.json({ error: 'A valid playlist setting ID is required.' }, { status: 400 })
  }

  try {
    await deleteMusicSettings(body.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}
