import { NextRequest } from 'next/server'
import { ADMIN_SESSION_COOKIE, verifyAdminSession } from '@/lib/admin-session'

export async function isAdminAuthenticated(request: NextRequest): Promise<boolean> {
  return verifyAdminSession(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)
}
