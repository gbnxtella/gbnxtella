import { NextRequest, NextResponse } from 'next/server'
import {
  ADMIN_SESSION_COOKIE,
  isAdminSessionConfigured,
  verifyAdminSession,
} from '@/lib/admin-session'

function isFixedAdminApi(pathname: string): boolean {
  return pathname === '/api/admin' || pathname.startsWith('/api/admin/')
}

function isFixedAdminPage(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/')
}

function hasSessionExemption(pathname: string): boolean {
  return pathname === '/api/admin/login' || pathname === '/api/admin/logout'
}

function unavailableResponse(isApi: boolean): NextResponse {
  if (isApi) {
    return NextResponse.json(
      { error: 'Admin authentication is not configured on this server.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  return new NextResponse('Admin authentication is not configured on this server.', {
    status: 503,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
  })
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const adminPage = isFixedAdminPage(pathname)
  const adminApi = isFixedAdminApi(pathname)

  if (pathname === '/admin/login' || hasSessionExemption(pathname)) return NextResponse.next()
  if (!adminPage && !adminApi) return NextResponse.next()

  if (!isAdminSessionConfigured()) return unavailableResponse(adminApi)

  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value
  if (await verifyAdminSession(token)) return NextResponse.next()

  if (adminPage) {
    const loginUrl = new URL('/admin/login', request.url)
    loginUrl.searchParams.set('returnTo', `${pathname}${request.nextUrl.search}`)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.json(
    { error: 'Admin authentication is required.' },
    { status: 401, headers: { 'Cache-Control': 'no-store' } },
  )
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*', '/api/spotify/:path*'],
}
