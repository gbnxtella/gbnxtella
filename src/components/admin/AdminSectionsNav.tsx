'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

const sections = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/letters', label: 'Letters' },
  { href: '/admin/confession', label: 'Confession' },
  { href: '/admin/music', label: 'Music' },
]

export function AdminSectionsNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [authError, setAuthError] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const refreshAdminSession = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/session', {
        cache: 'no-store',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error('Admin session could not be refreshed. Sign in again.')
      const payload: unknown = await response.json()
      if (
        typeof payload !== 'object' ||
        payload === null ||
        !('authenticated' in payload) ||
        payload.authenticated !== true
      ) {
        throw new Error('Admin session could not be refreshed. Sign in again.')
      }
      setAuthError(null)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Admin session could not be refreshed.'
      console.error('Unable to refresh the admin session:', error)
      setAuthError(message)
    }
  }, [])

  useEffect(() => {
    void refreshAdminSession()
    const timer = window.setInterval(() => void refreshAdminSession(), 4 * 60 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [refreshAdminSession])

  const logout = async () => {
    setIsLoggingOut(true)
    setAuthError(null)
    try {
      const response = await fetch('/api/admin/logout', {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
      })
      if (!response.ok) throw new Error('Logout failed. Please try again.')
      const payload: unknown = await response.json()
      if (
        typeof payload !== 'object' ||
        payload === null ||
        !('ok' in payload) ||
        payload.ok !== true
      ) {
        throw new Error('Logout failed. Please try again.')
      }
      router.replace('/admin/login')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Logout failed. Please try again.'
      console.error('Unable to log out of the admin session:', error)
      setAuthError(message)
      setIsLoggingOut(false)
    }
  }

  return (
    <>
      <nav aria-label="Admin settings sections" className="mt-6 flex flex-wrap gap-2 border-b border-gold-400/20 pb-5">
        {sections.map(({ href, label }) => {
          const active = pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`))
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full border px-4 py-2 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 ${
                active
                  ? 'border-gold-400 bg-gold-400 text-plum-950'
                  : 'border-gold-400/30 text-lavender-300 hover:border-gold-400 hover:text-ivory-50'
              }`}
            >
              {label}
            </Link>
          )
        })}
        <button
          type="button"
          onClick={() => void logout()}
          disabled={isLoggingOut}
          className="ml-auto rounded-full border border-gold-400/30 px-4 py-2 text-sm text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 disabled:cursor-wait disabled:opacity-60"
        >
          {isLoggingOut ? 'Logging out…' : 'Logout'}
        </button>
      </nav>
      {authError && (
        <p role="alert" className="mt-3 text-sm text-rose-300">
          {authError}
        </p>
      )}
    </>
  )
}
