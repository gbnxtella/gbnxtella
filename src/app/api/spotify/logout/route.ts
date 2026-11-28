import { NextResponse } from 'next/server'
import { SPOTIFY_OWNER_SESSION_COOKIE } from '@/lib/spotify'

export async function POST() {
  const response = NextResponse.json({ success: true })
  response.cookies.set(SPOTIFY_OWNER_SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
  return response
}
