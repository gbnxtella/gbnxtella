import { NextResponse } from 'next/server'
import { LOCAL_PHOTO_EFFECTS_CATALOG } from '@/lib/photobooth/effect-registry'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type RouteContext = {
  params: Promise<{ path: string[] }>
}

async function localStatus(context: RouteContext) {
  const { path } = await context.params
  const endpoint = path.join('/')
  if (path.length !== 1 || (endpoint !== 'effects' && endpoint !== 'health')) {
    return NextResponse.json({ error: 'Unknown photo-processing endpoint.' }, { status: 404 })
  }
  if (endpoint === 'health') {
    return NextResponse.json({
      status: 'ok',
      mode: 'local-only',
      capabilities: { browserCanvas: true, serverPhotoProcessing: false },
    }, { headers: { 'Cache-Control': 'no-store' } })
  }
  return NextResponse.json(LOCAL_PHOTO_EFFECTS_CATALOG, {
    headers: { 'Cache-Control': 'no-store' },
  })
}

export function GET(_request: Request, context: RouteContext) {
  return localStatus(context)
}

export function POST(_request: Request, _context: RouteContext) {
  return NextResponse.json(
    { error: 'Server photo processing is disabled. Only browser-local effects are available.' },
    { status: 405, headers: { 'Allow': 'GET', 'Cache-Control': 'no-store' } },
  )
}
