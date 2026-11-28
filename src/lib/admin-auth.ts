import { NextRequest } from 'next/server'
import {
  SPOTIFY_OWNER_SESSION_COOKIE,
  verifySpotifyOwnerSession,
} from '@/lib/spotify'
import { ADMIN_SESSION_COOKIE, verifyAdminSession } from '@/lib/admin-session'

export function isSpotifyOwnerAdmin(request: NextRequest): boolean {
  return verifySpotifyOwnerSession(
    request.cookies.get(SPOTIFY_OWNER_SESSION_COOKIE)?.value
  )
}

export async function isAdminAuthenticated(request: NextRequest): Promise<boolean> {
  return verifyAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)
}
