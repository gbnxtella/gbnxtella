import { readdir } from 'node:fs/promises'
import path from 'node:path'
import { NextResponse } from 'next/server'

const AUDIO_TYPES: Record<string, string> = {
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.oga': 'audio/ogg',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.weba': 'audio/webm',
  '.webm': 'audio/webm',
}

export const dynamic = 'force-dynamic'
export const revalidate = 0

export async function GET() {
  const musicDirectory = path.join(process.cwd(), 'public', 'music')

  try {
    const entries = await readdir(musicDirectory, { withFileTypes: true })
    const tracks = entries
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .flatMap((entry) => {
        const type = AUDIO_TYPES[path.extname(entry.name).toLowerCase()]
        if (!type) return []

        return [{
          filename: entry.name,
          publicUrl: `/music/${encodeURIComponent(entry.name)}`,
          type,
        }]
      })
      .sort((a, b) => a.filename.localeCompare(b.filename))

    return NextResponse.json(
      { tracks },
      {
        headers: {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      }
    )
  } catch {
    return NextResponse.json(
      { error: 'Local music is temporarily unavailable.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
