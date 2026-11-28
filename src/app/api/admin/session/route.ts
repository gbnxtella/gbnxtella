import { NextRequest, NextResponse } from 'next/server'
import {
  ADMIN_SESSION_COOKIE,
  isAdminSessionConfigured,
  refreshAdminSession,
} from '@/lib/admin-session'

export async function GET(request: NextRequest) {
  if (!isAdminSessionConfigured()) {
    return NextResponse.json(
      { error: 'Admin authentication is not configured on this server.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const session = await refreshAdminSession(
    request.cookies.get(ADMIN_SESSION_COOKIE)?.value,
  )
  if (!session) {
    return NextResponse.json(
      { error: 'Admin session is missing or expired.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const response = NextResponse.json(
    { authenticated: true },
    { headers: { 'Cache-Control': 'no-store' } },
  )
  response.cookies.set(ADMIN_SESSION_COOKIE, session.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: session.maxAge,
  })
  return response
}
