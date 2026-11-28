'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { usePathname } from 'next/navigation'
import type { SpotifyItemType } from '@/types'

interface PlaylistOption {
  id: string
  name: string
  description: string | null
  spotifyItemType: SpotifyItemType
  spotifyItemId: string
  spotifyUrl: string
  spotifyEmbedUrl: string
  isActive: boolean
  isDefault: boolean
}

type MusicState = 'loading' | 'ready' | 'error'

const PREFERENCE_KEY = 'ella-spotify-playlist'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parsePlaylists(payload: unknown): PlaylistOption[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.playlists)) return null

  return payload.playlists.flatMap((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.name !== 'string' ||
      !isSpotifyItemType(item.spotifyItemType) ||
      typeof item.spotifyItemId !== 'string' ||
      typeof item.spotifyUrl !== 'string' ||
      typeof item.spotifyEmbedUrl !== 'string'
    ) {
      return []
    }

    return [{
      id: item.id,
      name: item.name,
      description: typeof item.description === 'string' ? item.description : null,
      spotifyItemType: item.spotifyItemType,
      spotifyItemId: item.spotifyItemId,
      spotifyUrl: item.spotifyUrl,
      spotifyEmbedUrl: item.spotifyEmbedUrl,
      isActive: item.isActive === true,
      isDefault: item.isDefault === true,
    }]
  })
}

function isSpotifyItemType(value: unknown): value is SpotifyItemType {
  return value === 'playlist' || value === 'album' || value === 'track' || value === 'show' || value === 'episode'
}

function readPreference(): { id: string | null; blocked: boolean } {
  try {
    return { id: window.localStorage.getItem(PREFERENCE_KEY), blocked: false }
  } catch {
    return { id: null, blocked: true }
  }
}

export function MusicPlayer() {
  const pathname = usePathname()
  const hidden = pathname === '/entrance' || pathname.startsWith('/admin')
  const [playlists, setPlaylists] = useState<PlaylistOption[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [state, setState] = useState<MusicState>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [preferenceMessage, setPreferenceMessage] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    if (hidden) return () => controller.abort()

    async function loadPlaylists() {
      setState('loading')
      setErrorMessage('')

      try {
        const response = await fetch('/api/music/config', {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          const message = isRecord(payload) && typeof payload.error === 'string'
            ? payload.error
            : 'Music could not be loaded.'
          throw new Error(message)
        }

        const items = parsePlaylists(payload)
        if (!items) throw new Error('Music configuration is invalid.')

        const preference = readPreference()
        const preferredId = preference.id
        if (preference.blocked) {
          setPreferenceMessage('Your browser blocked saving playlist preferences.')
        }
        const preferred = items.find((playlist) => playlist.id === preferredId)
        const fallback = items.find((playlist) => playlist.isActive)
          ?? items.find((playlist) => playlist.isDefault)

        if (preferredId && !preferred) {
          try {
            window.localStorage.removeItem(PREFERENCE_KEY)
          } catch {
            setPreferenceMessage('Your browser could not clear an unavailable playlist preference.')
          }
        }

        setPlaylists(items)
        setSelectedId((preferred ?? fallback)?.id ?? '')
        setState('ready')
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setErrorMessage(error instanceof Error ? error.message : 'Music could not be loaded.')
        setState('error')
      }
    }

    void loadPlaylists()
    return () => controller.abort()
  }, [hidden, retry])

  const selected = useMemo(
    () => playlists.find((playlist) => playlist.id === selectedId) ?? null,
    [playlists, selectedId]
  )

  const selectPlaylist = useCallback((id: string) => {
    setSelectedId(id)
    setPreferenceMessage('')
    try {
      window.localStorage.setItem(PREFERENCE_KEY, id)
    } catch {
      setPreferenceMessage('Your browser blocked saving this playlist choice.')
    }
  }, [])

  if (hidden) return null

  if (state === 'loading') {
    return (
      <aside
        aria-live="polite"
        className="fixed bottom-4 left-4 z-40 w-[min(280px,calc(100vw-2rem))] rounded-xl border border-gold-400/25 bg-plum-900/95 p-3 text-sm text-lavender-300 shadow-[0_12px_35px_rgba(13,7,18,.28)]"
      >
        Loading music…
      </aside>
    )
  }

  if (state === 'error') {
    return (
      <aside
        aria-live="polite"
        className="fixed bottom-4 left-4 z-40 w-[min(280px,calc(100vw-2rem))] rounded-xl border border-gold-400/25 bg-plum-900/95 p-3 text-sm text-ivory-50 shadow-[0_12px_35px_rgba(13,7,18,.28)]"
      >
        <p role="status">{errorMessage}</p>
        <button
          type="button"
          onClick={() => setRetry((value) => value + 1)}
          className="mt-2 rounded-full border border-gold-400/50 px-3 py-1 text-xs text-gold-400 transition hover:bg-gold-400/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
        >
          Try again
        </button>
      </aside>
    )
  }

  if (!selected) {
    return (
      <aside
        aria-live="polite"
        className="fixed bottom-4 left-4 z-40 w-[min(280px,calc(100vw-2rem))] rounded-xl border border-gold-400/25 bg-plum-900/95 p-3 text-sm text-lavender-300 shadow-[0_12px_35px_rgba(13,7,18,.28)]"
      >
        Music will find its way here when a playlist is added.
      </aside>
    )
  }

  return (
    <aside className="fixed bottom-4 left-4 z-40 w-[min(300px,calc(100vw-2rem))] rounded-xl border border-gold-400/25 bg-plum-900/95 p-3 text-ivory-50 shadow-[0_12px_35px_rgba(13,7,18,.28)] backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-serif text-base text-gold-400">{selected.name}</p>
          {selected.description && <p className="truncate text-xs text-lavender-300">{selected.description}</p>}
        </div>
        <a
          href={selected.spotifyUrl}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 rounded-full border border-gold-400/35 px-2.5 py-1 text-xs text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
        >
          Open Spotify
        </a>
      </div>
      {playlists.length > 1 && (
        <label className="mb-2 block">
          <span className="sr-only">Choose a playlist</span>
          <select
            value={selected.id}
            onChange={(event) => selectPlaylist(event.target.value)}
            className="w-full rounded-md border border-gold-400/25 bg-plum-900 px-2 py-1.5 text-sm text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
          >
            {playlists.map((playlist) => (
              <option key={playlist.id} value={playlist.id}>{playlist.name}</option>
            ))}
          </select>
        </label>
      )}
      <iframe
        title={`Spotify ${selected.spotifyItemType}: ${selected.name}`}
        src={selected.spotifyEmbedUrl}
        className={`w-full rounded-xl border-0 ${selected.spotifyItemType === 'album' ? 'h-[352px]' : selected.spotifyItemType === 'track' || selected.spotifyItemType === 'show' || selected.spotifyItemType === 'episode' ? 'h-[152px]' : 'h-20'}`}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      />
      {preferenceMessage && (
        <p role="status" className="mt-1 text-xs text-lavender-300">{preferenceMessage}</p>
      )}
    </aside>
  )
}
