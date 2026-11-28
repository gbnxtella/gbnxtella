import { NextRequest, NextResponse } from 'next/server'
import { updateSettings } from '@/services/settings'
import {
  setActiveMusicPlaylist,
  setDefaultMusicPlaylist,
  updateMusicSettings,
} from '@/services/music'
import { parsePlayerCustomizationSettings } from '@/lib/player-customization'
import { getOwnerSettings } from '@/services/settings'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function errorResponse(error: unknown) {
  if (error instanceof Error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ error: 'Unable to update music settings.' }, { status: 500 })
}

export async function GET() {
  try {
    const settings = await getOwnerSettings()
    return NextResponse.json({
      enable_music: settings.enable_music,
      random_selection_enabled: settings.random_selection_enabled,
      auto_start_enabled: settings.auto_start_enabled,
      change_on_new_session: settings.change_on_new_session,
      default_volume: settings.default_volume,
      auto_next: settings.auto_next,
      default_visibility: settings.default_visibility,
      player_customization: settings.player_customization,
    })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function PATCH(request: NextRequest) {
  try {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
    }

    if (!isRecord(body)) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }

    const musicUpdates: Record<string, string> = {}
    const booleanSettings: Array<[string, string]> = [
      ['enableMusic', 'enable_music'],
      ['randomSelection', 'random_selection_enabled'],
      ['autoStart', 'auto_start_enabled'],
      ['changeOnNewSession', 'change_on_new_session'],
      ['autoNext', 'auto_next'],
    ]

    for (const [bodyKey, settingKey] of booleanSettings) {
      if (bodyKey in body) {
        if (typeof body[bodyKey] !== 'boolean') {
          return NextResponse.json({ error: `${bodyKey} must be a boolean.` }, { status: 400 })
        }
        musicUpdates[settingKey] = String(body[bodyKey])
      }
    }

    if ('defaultVolume' in body) {
      if (
        typeof body.defaultVolume !== 'number' ||
        !Number.isInteger(body.defaultVolume) ||
        body.defaultVolume < 0 ||
        body.defaultVolume > 100
      ) {
        return NextResponse.json({ error: 'defaultVolume must be an integer from 0 to 100.' }, { status: 400 })
      }
      musicUpdates.default_volume = String(body.defaultVolume)
    }

    if ('defaultVisibility' in body) {
      if (
        body.defaultVisibility !== 'expanded' &&
        body.defaultVisibility !== 'minimized' &&
        body.defaultVisibility !== 'hidden'
      ) {
        return NextResponse.json(
          { error: 'defaultVisibility must be expanded, minimized, or hidden.' },
          { status: 400 }
        )
      }
      musicUpdates.default_visibility = body.defaultVisibility
    }

    if ('playerCustomization' in body) {
      const customization = parsePlayerCustomizationSettings(body.playerCustomization)
      if (!customization) {
        return NextResponse.json({ error: 'Player customization settings are invalid.' }, { status: 400 })
      }
      musicUpdates.player_customization = JSON.stringify(customization)
    }

    if ('is_active' in body) {
      if (typeof body.is_active !== 'string') {
        return NextResponse.json({ error: 'is_active must be a playlist ID.' }, { status: 400 })
      }
      await setActiveMusicPlaylist(body.is_active)
    }

    if ('is_default' in body) {
      if (typeof body.is_default !== 'string') {
        return NextResponse.json({ error: 'is_default must be a playlist ID.' }, { status: 400 })
      }
      await setDefaultMusicPlaylist(body.is_default)
    }

    if ('id' in body || 'playlist_name' in body) {
      if (typeof body.id !== 'string' || typeof body.playlist_name !== 'string') {
        return NextResponse.json(
          { error: 'id and playlist_name must both be provided as strings.' },
          { status: 400 }
        )
      }
      await updateMusicSettings(body.id, {
        playlist_name: body.playlist_name
      })
    }

    if (Object.keys(musicUpdates).length > 0) {
      const updated = await updateSettings(musicUpdates)
      if (!updated) {
        return NextResponse.json({ error: 'Music settings could not be saved.' }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}