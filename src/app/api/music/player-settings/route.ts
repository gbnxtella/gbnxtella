import { NextResponse } from 'next/server'
import { getPublicPlayerSettings } from '@/services/settings'

export async function GET() {
  try {
    return NextResponse.json(await getPublicPlayerSettings(), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('Unable to load public player settings:', error)
    return NextResponse.json({ error: 'Player settings could not be loaded.' }, { status: 500 })
  }
}
