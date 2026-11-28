'use client'

import { FormEvent, useState } from 'react'

function getReturnTo(): string {
  const value = new URLSearchParams(window.location.search).get('returnTo')
  if (!value || !value.startsWith('/admin') || value.startsWith('//') || value.includes('\\')) {
    return '/admin'
  }
  return value
}

export default function AdminLoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, returnTo: getReturnTo() }),
      })
      const result: unknown = await response.json()
      if (!response.ok) {
        const message =
          typeof result === 'object' &&
          result !== null &&
          'error' in result &&
          typeof result.error === 'string'
            ? result.error
            : 'Unable to sign in.'
        setError(message)
        return
      }

      const destination =
        typeof result === 'object' &&
        result !== null &&
        'redirectTo' in result &&
        typeof result.redirectTo === 'string' &&
        result.redirectTo.startsWith('/admin') &&
        !result.redirectTo.startsWith('//')
          ? result.redirectTo
          : '/admin'
      window.location.replace(destination)
    } catch {
      setError('Unable to reach the sign-in service. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="garden-page flex min-h-screen items-center justify-center px-5 py-12 text-ivory-50">
      <section className="w-full max-w-md rounded-3xl border border-gold-400/25 bg-plum-950/80 p-8 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
          Site administration
        </p>
        <h1 className="mt-3 font-serif text-3xl">Admin sign in</h1>
        <p className="mt-3 text-sm leading-6 text-lavender-300">
          Sign in with the administrator credentials to continue.
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="admin-username">
              Username
            </label>
            <input
              autoComplete="username"
              className="w-full rounded-xl border border-gold-400/30 bg-plum-900 px-4 py-3 text-ivory-50 outline-none transition focus:border-gold-400 focus:ring-2 focus:ring-gold-400/30"
              id="admin-username"
              name="username"
              onChange={(event) => setUsername(event.target.value)}
              required
              value={username}
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium" htmlFor="admin-password">
              Password
            </label>
            <input
              autoComplete="current-password"
              className="w-full rounded-xl border border-gold-400/30 bg-plum-900 px-4 py-3 text-ivory-50 outline-none transition focus:border-gold-400 focus:ring-2 focus:ring-gold-400/30"
              id="admin-password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>

          {error && (
            <p aria-live="polite" className="text-sm text-rose-300" role="alert">
              {error}
            </p>
          )}

          <button
            className="w-full rounded-full bg-gold-400 px-5 py-3 font-semibold text-plum-950 transition hover:bg-gold-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={submitting}
            type="submit"
          >
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}
