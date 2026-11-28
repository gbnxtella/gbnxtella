import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SPOTIFY_OWNER_SESSION_COOKIE, verifySpotifyOwnerSession } from '@/lib/spotify'

export async function requireSpotifyOwner(): Promise<void> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SPOTIFY_OWNER_SESSION_COOKIE)?.value
  if (!verifySpotifyOwnerSession(token)) redirect('/admin/music')
}
