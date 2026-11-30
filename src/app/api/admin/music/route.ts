import { NextRequest, NextResponse } from 'next/server'
import { parsePlayerCustomizationSettings } from '@/lib/player-customization'
import { getOwnerSettings, updateSettings } from '@/services/settings'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function serviceUnavailable(error: unknown): boolean {
  return error instanceof Error && /configuration|SUPABASE_SERVICE_ROLE_KEY/i.test(error.message)
}

export async function GET() {
  try {
    const settings = await getOwnerSettings()
    return NextResponse.json(
      {
        automaticRandomPlayback: settings.automatic_random_playback,
        defaultVolume: settings.default_volume,
        customization: settings.player_customization,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    console.error('Unable to load admin music player settings:', error)
    return NextResponse.json(
      { error: 'Music player settings could not be loaded.' },
      { status: serviceUnavailable(error) ? 503 : 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}

export async function PATCH(request: NextRequest) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 })
  }

  if (!isRecord(body)) {
    return NextResponse.json({ error: 'Invalid music player settings.' }, { status: 400 })
  }

  const allowedFields = new Set(['automaticRandomPlayback', 'defaultVolume', 'customization'])
  if (Object.keys(body).some((key) => !allowedFields.has(key))) {
    return NextResponse.json({ error: 'The request contains unsupported settings.' }, { status: 400 })
  }

  const updates: Record<string, string> = {}
  if ('automaticRandomPlayback' in body) {
    if (typeof body.automaticRandomPlayback !== 'boolean') {
      return NextResponse.json({ error: 'Automatic random playback must be enabled or disabled.' }, { status: 400 })
    }
    updates.automatic_random_playback = String(body.automaticRandomPlayback)
  }
  if ('defaultVolume' in body) {
    if (
      typeof body.defaultVolume !== 'number' ||
      !Number.isInteger(body.defaultVolume) ||
      body.defaultVolume < 0 ||
      body.defaultVolume > 100
    ) {
      return NextResponse.json({ error: 'Default volume must be a whole number from 0 to 100.' }, { status: 400 })
    }
    updates.default_volume = String(body.defaultVolume)
  }
  if ('customization' in body) {
    const customization = parsePlayerCustomizationSettings(body.customization)
    if (!customization) {
      return NextResponse.json({ error: 'Player appearance settings are invalid.' }, { status: 400 })
    }
    updates.player_customization = JSON.stringify(customization)
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: 'No music player settings were provided.' }, { status: 400 })
  }

  try {
    const saved = await updateSettings(updates)
    if (!saved) {
      return NextResponse.json({ error: 'Music player settings could not be saved.' }, { status: 500 })
    }
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Unable to save admin music player settings:', error)
    return NextResponse.json(
      { error: 'Music player settings could not be saved.' },
      { status: serviceUnavailable(error) ? 503 : 500, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
