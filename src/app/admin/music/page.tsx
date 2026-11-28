'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Music2,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react'
import type { MusicSettings, SpotifyItemType, SpotifyPlaylist } from '@/types'
import { parseSpotifyItem } from '@/lib/spotify-content'
import { AdminSectionsNav } from '@/components/admin/AdminSectionsNav'
import { PlayerCustomizationPanel } from '@/components/admin/PlayerCustomizationPanel'

type LoadState = 'loading' | 'ready' | 'error'

function getSpotifyCallbackError(code: string): string {
  switch (code) {
    case 'cancelled':
      return 'Spotify sign-in was cancelled.'
    case 'state':
      return 'Spotify sign-in expired or could not be verified. Retry from the admin address shown by your callback URL and keep it consistent with SPOTIFY_REDIRECT_URI.'
    case 'setup':
      return 'Spotify is not configured yet. Check the server environment settings.'
    case 'schema':
      return 'Supabase is missing the Spotify token scope column. Apply supabase/migrations/004_spotify_web_playback.sql, then reconnect Spotify.'
    case 'owner':
      return 'Only the Spotify account configured for this site can manage playlists.'
    case 'spotify':
      return 'Spotify rejected access. Check that the owner account is allowlisted and playlist access is enabled.'
    default:
      return 'Spotify could not complete the connection. Try again.'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isSpotifyItemType(value: unknown): value is SpotifyItemType {
  return value === 'playlist' || value === 'album' || value === 'track' || value === 'show' || value === 'episode'
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const payload: unknown = await response.json()
  if (!isRecord(payload)) throw new Error('The server returned an invalid response.')
  return payload
}

function isMusicSettings(value: unknown): value is MusicSettings {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.playlist_name === 'string' &&
    (value.description === null || typeof value.description === 'string') &&
    (value.spotify_playlist_id === null || typeof value.spotify_playlist_id === 'string') &&
    (value.spotify_playlist_uri === null || typeof value.spotify_playlist_uri === 'string') &&
    (value.spotify_item_type === null || isSpotifyItemType(value.spotify_item_type)) &&
    (value.spotify_item_id === null || typeof value.spotify_item_id === 'string') &&
    typeof value.is_active === 'boolean' &&
    typeof value.is_enabled === 'boolean' &&
    typeof value.is_default === 'boolean' &&
    typeof value.display_order === 'number' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
  )
}

function isSpotifyPlaylist(value: unknown): value is SpotifyPlaylist {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    (value.description === null || typeof value.description === 'string') &&
    Array.isArray(value.images) &&
    value.images.every((image) =>
      isRecord(image) &&
      typeof image.url === 'string' &&
      typeof image.height === 'number' &&
      typeof image.width === 'number'
    ) &&
    isRecord(value.external_urls) &&
    typeof value.external_urls.spotify === 'string' &&
    isRecord(value.tracks) &&
    typeof value.tracks.total === 'number'
  )
}

function isArrayOf<T>(value: unknown, guard: (item: unknown) => item is T): value is T[] {
  return Array.isArray(value) && value.every(guard)
}

type PlayerVisibility = 'expanded' | 'minimized' | 'hidden'

function PlaybackAppearancePreview({
  visibility,
  volume,
}: {
  visibility: PlayerVisibility
  volume: number
}) {
  const playIcon = (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#d6b56d] text-[#24152f]">
      <Play aria-hidden="true" size={18} fill="currentColor" />
    </span>
  )

  return (
    <figure className="mt-6 max-w-md">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium text-ivory-50">Custom player preview</span>
        <span className="text-xs text-lavender-300">Visual only · no audio</span>
      </figcaption>

      <div aria-hidden="true">
        {visibility === 'hidden' ? (
          <div className="flex w-fit max-w-full items-center gap-2 rounded-full border border-[#d6b56d]/30 bg-[#24152f]/95 p-2 text-[#fff7ed] shadow-[0_16px_48px_rgba(13,7,18,.4)] backdrop-blur-xl">
            {playIcon}
            <span className="max-w-28 truncate px-1 text-xs text-[#c9b6e4]">Music</span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#e8d4a2]">
              <ChevronUp aria-hidden="true" size={20} />
            </span>
          </div>
        ) : (
          <div className="w-full overflow-hidden rounded-[1.35rem] border border-[#d6b56d]/25 bg-[#24152f]/95 text-[#fff7ed] shadow-[0_18px_56px_rgba(13,7,18,.42)] backdrop-blur-xl">
            <div className={`flex items-center gap-3 ${visibility === 'minimized' ? 'p-2.5' : 'p-4 pb-3'}`}>
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#35204f] text-[#d6b56d]">
                <Music2 aria-hidden="true" size={21} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-base leading-tight text-[#e8d4a2]">A song for you</p>
                <p className="mt-1 truncate text-xs leading-tight text-[#c9b6e4]">Spotify</p>
                {visibility === 'expanded' && (
                  <p className="mt-1.5 truncate text-[0.68rem] leading-tight text-[#c9b6e4]/80">Ready to play</p>
                )}
              </div>

              {visibility === 'minimized' ? playIcon : (
                <div className="flex shrink-0 items-center gap-1">
                  {playIcon}
                  <span className="flex h-11 w-9 items-center justify-center rounded-full text-[#c9b6e4]">
                    <ChevronDown aria-hidden="true" size={19} />
                  </span>
                </div>
              )}
            </div>

            {visibility === 'minimized' ? (
              <div className="flex items-center justify-between border-t border-white/10 px-4 py-1.5">
                <span className="truncate text-[0.68rem] text-[#c9b6e4]/80">Ready to play</span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#e8d4a2]">
                  <ChevronUp aria-hidden="true" size={19} />
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#c9b6e4]">
                  <span className="text-lg leading-none">×</span>
                </span>
              </div>
            ) : (
              <div className="px-4 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-9 text-right text-[0.65rem] tabular-nums text-[#c9b6e4]">0:00</span>
                  <div className="h-1 min-w-0 flex-1 rounded-full bg-white/15">
                    <div className="h-full w-0 rounded-full bg-[#d6b56d]" />
                  </div>
                  <span className="w-9 text-[0.65rem] tabular-nums text-[#c9b6e4]">0:00</span>
                </div>

                <div className="mt-1 flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[#e8d4a2]">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full">
                      <SkipBack aria-hidden="true" size={19} fill="currentColor" />
                    </span>
                    <span className="flex h-11 w-11 items-center justify-center rounded-full">
                      <SkipForward aria-hidden="true" size={19} fill="currentColor" />
                    </span>
                  </div>

                  <div className="flex min-w-0 items-center gap-2">
                    <Volume2 aria-hidden="true" className="text-[#c9b6e4]" size={16} />
                    <div className="h-1 w-20 rounded-full bg-white/15 sm:w-24">
                      <div
                        className="h-full rounded-full bg-[#d6b56d]"
                        style={{ width: `${volume}%` }}
                      />
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#e8d4a2]">
                      <ExternalLink aria-hidden="true" size={17} />
                    </span>
                  </div>
                </div>
                <div className="mt-1 flex justify-end">
                  <span className="min-h-9 rounded-full px-3 text-xs leading-9 text-[#c9b6e4]">Hide player</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="mt-2 text-xs text-lavender-300">
        Sample track details are placeholders. This preview has no playback or interactive controls.
      </p>
    </figure>
  )
}

export default function MusicSettingsPage() {
  const [state, setState] = useState<LoadState>('loading')
  const [settings, setSettings] = useState<MusicSettings[]>([])
  const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylist[]>([])
  const [draftNames, setDraftNames] = useState<Record<string, string>>({})
  const [draftDescriptions, setDraftDescriptions] = useState<Record<string, string>>({})
  const [spotifyLink, setSpotifyLink] = useState('')
  const [entryName, setEntryName] = useState('')
  const [entryDescription, setEntryDescription] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [spotifyLibraryError, setSpotifyLibraryError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')

  const [musicSettings, setMusicSettings] = useState<{
    enableMusic: boolean
    randomSelection: boolean
    autoStart: boolean
    changeOnNewSession: boolean
    defaultVolume: number
    autoNext: boolean
    defaultVisibility: 'expanded' | 'minimized' | 'hidden'
  }>({
    enableMusic: true,
    randomSelection: true,
    autoStart: true,
    changeOnNewSession: true,
    defaultVolume: 30,
    autoNext: true,
    defaultVisibility: 'expanded',
  })

  const loadMusicSettings = useCallback(async () => {
    try {
      const response = await fetch('/api/admin/music-settings', { cache: 'no-store' })
      const settings: unknown = await response.json()

      if (!response.ok || !isRecord(settings)) {
        throw new Error(
          isRecord(settings) && typeof settings.error === 'string'
            ? settings.error
            : 'Music settings could not be loaded.'
        )
      }

      if (isRecord(settings)) {
        setMusicSettings({
          enableMusic: settings.enable_music !== false && settings.enable_music !== 'false',
          randomSelection: settings.random_selection_enabled === true,
          autoStart: settings.auto_start_enabled !== false && settings.auto_start_enabled !== 'false',
          changeOnNewSession: settings.change_on_new_session === true,
          defaultVolume: typeof settings.default_volume === 'number' ? settings.default_volume : 50,
          autoNext: settings.auto_next !== false && settings.auto_next !== 'false',
          defaultVisibility:
            settings.default_visibility === 'minimized' || settings.default_visibility === 'hidden'
              ? settings.default_visibility
              : 'expanded',
        })
      }
    } catch (error) {
      console.error('Failed to load music settings:', error)
      setErrorMessage(error instanceof Error ? error.message : 'Music settings could not be loaded.')
    }
  }, [])

  const updateMusicSettings = async (updates: Partial<typeof musicSettings>): Promise<void> => {
    setBusyId('settings-update')
    setErrorMessage('')
    setNotice('')

    try {
      const response = await fetch('/api/admin/music-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      })

      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Music settings could not be updated.')
      }

      setMusicSettings((current) => ({ ...current, ...updates }))
      setNotice('Music settings saved.')
      await loadSettings()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Music settings could not be updated.')
    } finally {
      setBusyId('')
    }
  }

  const savePlaybackSettings = () => {
    void updateMusicSettings({
      defaultVolume: musicSettings.defaultVolume,
      autoNext: musicSettings.autoNext,
      defaultVisibility: musicSettings.defaultVisibility,
    })
  }

  const loadSettings = useCallback(async () => {
    setState('loading')
    setErrorMessage('')
    setSpotifyLibraryError('')

    try {
      const params = new URLSearchParams(window.location.search)
      const callbackError = params.get('error')
      if (callbackError) {
        setErrorMessage(getSpotifyCallbackError(callbackError))
        window.history.replaceState({}, '', window.location.pathname)
      }

      const handoff = params.get('handoff')
      if (handoff) {
        const handoffResponse = await fetch('/api/spotify/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session: handoff }),
          cache: 'no-store',
        })
        window.history.replaceState({}, '', window.location.pathname + (params.get('connected') === '1' ? '?connected=1' : ''))
        if (!handoffResponse.ok) {
          setSpotifyLibraryError('Spotify could not be connected. You can still use every admin feature and local music.')
        }
      }

      const settingsResponse = await fetch('/api/admin/music', { cache: 'no-store' })
      if (settingsResponse.status === 401) {
        throw new Error('Your admin session expired. Sign in again to continue.')
      }

      const settingsPayload = await readJson(settingsResponse)
      if (!settingsResponse.ok || !isArrayOf(settingsPayload.playlists, isMusicSettings)) {
        throw new Error(typeof settingsPayload.error === 'string'
          ? settingsPayload.error
          : 'Playlist settings could not be loaded.')
      }

      setSettings(settingsPayload.playlists)
      try {
        const spotifyResponse = await fetch('/api/spotify/playlists', { cache: 'no-store' })
        if (spotifyResponse.status === 401) {
          throw new Error('Connect Spotify only if you want to browse its library. Admin and local music work without it.')
        }
        const spotifyPayload = await readJson(spotifyResponse)
        if (!spotifyResponse.ok || !isArrayOf(spotifyPayload.playlists, isSpotifyPlaylist)) {
          throw new Error(typeof spotifyPayload.error === 'string'
            ? spotifyPayload.error
            : 'Your Spotify playlists could not be loaded.')
        }
        setSpotifyPlaylists(spotifyPayload.playlists)
      } catch (error) {
        setSpotifyPlaylists([])
        setSpotifyLibraryError(error instanceof Error ? error.message : 'Your Spotify playlists could not be loaded.')
      }

      setState('ready')

      if (params.get('connected') === '1') {
        setNotice('Spotify is connected to this site.')
        window.history.replaceState({}, '', window.location.pathname)
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Playlist settings could not be loaded.')
      setState('error')
    }
  }, [])

  useEffect(() => {
    void loadSettings()
  }, [loadSettings])

  useEffect(() => {
    void loadMusicSettings()
  }, [loadMusicSettings])

  const addedIds = useMemo(
    () => new Set(settings
      .filter((item) => item.spotify_item_type === 'playlist')
      .map((item) => item.spotify_item_id)
      .filter((id): id is string => Boolean(id))),
    [settings]
  )
  const availablePlaylists = spotifyPlaylists.filter((playlist) => !addedIds.has(playlist.id))
  const parsedSpotifyItem = useMemo(() => parseSpotifyItem(spotifyLink), [spotifyLink])

  const sendUpdate = async (id: string, updates: Record<string, string | number | boolean>) => {
    setBusyId(id)
    setErrorMessage('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/music', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...updates }),
      })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Playlist settings could not be updated.')
      }
      setNotice('Playlist settings saved.')
      await loadSettings()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Playlist settings could not be updated.')
    } finally {
      setBusyId('')
    }
  }

  const addPlaylist = async (playlist: SpotifyPlaylist) => {
    setBusyId(playlist.id)
    setErrorMessage('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spotifyPlaylistId: playlist.id }),
      })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Playlist could not be added.')
      }
      setNotice(`Added “${playlist.name}” to the site.`)
      await loadSettings()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Playlist could not be added.')
    } finally {
      setBusyId('')
    }
  }

  const addSpotifyItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!parsedSpotifyItem) return
    setBusyId('new-item')
    setErrorMessage('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spotifyLink,
          name: entryName,
          description: entryDescription,
        }),
      })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Spotify content could not be added.')
      }
      setSpotifyLink('')
      setEntryName('')
      setEntryDescription('')
      setNotice('Spotify content added.')
      await loadSettings()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Spotify content could not be added.')
    } finally {
      setBusyId('')
    }
  }

  const removePlaylist = async (playlist: MusicSettings) => {
    if (!window.confirm(`Remove “${playlist.playlist_name}” from the site? This will not change Spotify.`)) {
      return
    }

    setBusyId(playlist.id)
    setErrorMessage('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/music', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: playlist.id }),
      })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Playlist could not be removed.')
      }
      setNotice(`Removed “${playlist.playlist_name}” from the site.`)
      await loadSettings()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Playlist could not be removed.')
    } finally {
      setBusyId('')
    }
  }

  const movePlaylist = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= settings.length) return

    const current = settings[index]
    const target = settings[targetIndex]
    setBusyId(current.id)
    setErrorMessage('')
    setNotice('')
    try {
      const [first, second] = await Promise.all([
        fetch('/api/admin/music', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: current.id, display_order: target.display_order }),
        }),
        fetch('/api/admin/music', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: target.id, display_order: current.display_order }),
        }),
      ])
      if (!first.ok || !second.ok) {
        throw new Error('Playlist order could not be saved.')
      }
      await loadSettings()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Playlist order could not be saved.')
    } finally {
      setBusyId('')
    }
  }

  const logout = async () => {
    setBusyId('logout')
    try {
      const response = await fetch('/api/spotify/logout', { method: 'POST' })
      if (!response.ok) throw new Error('Spotify session could not be closed.')
      setState('ready')
      setSpotifyPlaylists([])
      setSpotifyLibraryError('Spotify is disconnected. Admin and local music remain available.')
      setNotice('Spotify was disconnected. Your admin session is still active.')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Spotify session could not be closed.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <main className="garden-page min-h-screen px-5 pb-16 pt-12 text-ivory-50 md:px-8">
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-flex rounded-full border border-gold-400/35 px-4 py-2 text-sm text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400">
          Return to the garden
        </Link>
        <header className="mt-10 max-w-2xl">
          <h1 className="font-serif text-4xl text-ivory-50 md:text-5xl">Garden settings</h1>
          <p className="mt-3 text-lavender-300">
            Manage the letters, confession, and music settings shown on the site.
          </p>
        </header>

        {state === 'ready' && <AdminSectionsNav />}
        {notice && <p role="status" className="mt-6 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-100">{notice}</p>}
        {errorMessage && <p role="alert" className="mt-6 rounded-lg border border-pink-200/30 bg-plum-900 px-4 py-3 text-sm text-pink-100">{errorMessage}</p>}

        {state === 'loading' && <p role="status" className="mt-8 text-lavender-300">Loading playlist settings…</p>}
        {state === 'error' && (
          <div className="mt-8">
            <button type="button" onClick={() => void loadSettings()} className="rounded-full bg-gold-400 px-5 py-2.5 font-semibold text-plum-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Try again
            </button>
          </div>
        )}
        {state === 'ready' && (
          <>
            <section aria-labelledby="admin-music-settings-heading" className="mt-14 border-t border-gold-400/20 pt-10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 id="admin-music-settings-heading" className="font-serif text-lg">Music features</h2>
              </div>

              <div className="mt-6 space-y-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={musicSettings.enableMusic}
                    onChange={(e) => void updateMusicSettings({ enableMusic: e.target.checked })}
                    className="rounded border border-gold-400/30 px-2 py-1 bg-plum-900/40 text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                  />
                  Enable music feature
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={musicSettings.randomSelection}
                    onChange={(e) => void updateMusicSettings({ randomSelection: e.target.checked })}
                    className="rounded border border-gold-400/30 px-2 py-1 bg-plum-900/40 text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                  />
                  Random selection on new session
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={musicSettings.autoStart}
                    onChange={(e) => void updateMusicSettings({ autoStart: e.target.checked })}
                    className="rounded border border-gold-400/30 px-2 py-1 bg-plum-900/40 text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                  />
                  Auto-start on session
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={musicSettings.changeOnNewSession}
                    onChange={(e) => void updateMusicSettings({ changeOnNewSession: e.target.checked })}
                    className="rounded border border-gold-400/30 px-2 py-1 bg-plum-900/40 text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                  />
                  Change track on new session
                </label>

                <label className="block max-w-xs text-sm text-lavender-200">
                  Default volume ({musicSettings.defaultVolume}%)
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={musicSettings.defaultVolume}
                    onChange={(event) => {
                      const defaultVolume = Number(event.target.value)
                      setMusicSettings((current) => ({ ...current, defaultVolume }))
                    }}
                    className="mt-2 block w-full accent-gold-400"
                  />
                </label>

                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={musicSettings.autoNext}
                    onChange={(event) => setMusicSettings((current) => ({ ...current, autoNext: event.target.checked }))}
                    className="rounded border border-gold-400/30 px-2 py-1 bg-plum-900/40 text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                  />
                  Automatically play the next track
                </label>

                <label className="block max-w-xs text-sm text-lavender-200">
                  Default player visibility
                  <select
                    value={musicSettings.defaultVisibility}
                    onChange={(event) => {
                      const visibility = event.target.value
                      if (visibility === 'expanded' || visibility === 'minimized' || visibility === 'hidden') {
                        setMusicSettings((current) => ({ ...current, defaultVisibility: visibility }))
                      }
                    }}
                    className="mt-1 block w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2 text-ivory-50"
                  >
                    <option value="expanded">Expanded</option>
                    <option value="minimized">Minimized</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </label>

                <PlaybackAppearancePreview
                  visibility={musicSettings.defaultVisibility}
                  volume={musicSettings.defaultVolume}
                />

                <button
                  type="button"
                  disabled={busyId === 'settings-update'}
                  onClick={savePlaybackSettings}
                  className="rounded-full border border-gold-400/35 px-4 py-2 text-sm text-ivory-50 transition hover:border-gold-400 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                >
                  {busyId === 'settings-update' ? 'Saving…' : 'Save playback defaults'}
                </button>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="site-playlists-heading" className="font-serif text-3xl">Music</h2>
                  <p className="mt-2 text-sm text-lavender-300">Visitors can choose any enabled Spotify item.</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === 'logout'}
                  onClick={() => void logout()}
                  className="rounded-full border border-gold-400/35 px-4 py-2 text-sm text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
                >
                  Disconnect Spotify
                </button>
              </div>

              <section aria-labelledby="spotify-link-heading" className="mt-8">
                <h2 id="spotify-link-heading" className="font-serif text-2xl">Add by Spotify share link</h2>
                <p className="mt-1 text-sm text-lavender-300">
                  Paste a playlist, album, track, show, or episode link (for example a Spotify share URL). This is the most reliable way to add music.
                </p>
                <form onSubmit={addSpotifyItem} className="mt-5 grid gap-4 rounded-2xl border border-gold-400/20 bg-plum-900/45 p-5 md:grid-cols-2">
                  <label className="block text-sm text-lavender-200 md:col-span-2">
                    Spotify link or URI
                    <input
                      required
                      value={spotifyLink}
                      onChange={(event) => setSpotifyLink(event.target.value)}
                      placeholder="https://open.spotify.com/playlist/…"
                      className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50 placeholder:text-lavender-300/50"
                    />
                  </label>
                  <label className="block text-sm text-lavender-200">
                    Display title
                    <input required maxLength={120} value={entryName} onChange={(event) => setEntryName(event.target.value)} placeholder="Rafaella" className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                  </label>
                  <label className="block text-sm text-lavender-200">
                    Description
                    <input maxLength={500} value={entryDescription} onChange={(event) => setEntryDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                  </label>
                  {parsedSpotifyItem && (
                    <div className="md:col-span-2">
                      <p className="mb-2 text-xs uppercase tracking-[.15em] text-lavender-300">Spotify preview · {parsedSpotifyItem.type}</p>
                      <iframe
                        title={`Spotify preview: ${entryName || parsedSpotifyItem.type}`}
                        src={parsedSpotifyItem.embedUrl}
                        className={`w-full max-w-xl rounded-xl border-0 ${parsedSpotifyItem.type === 'track' ? 'h-[152px]' : 'h-[352px]'}`}
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      />
                    </div>
                  )}
                  <button type="submit" disabled={!parsedSpotifyItem || !entryName.trim() || busyId === 'new-item'} className="w-fit rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-900 disabled:opacity-50">
                    {busyId === 'new-item' ? 'Adding…' : 'Add to site'}
                  </button>
                </form>
              </section>

              {settings.length === 0 && (
                <p className="mt-5 rounded-xl border border-gold-400/20 px-4 py-5 text-sm text-lavender-300">
                  No Spotify content on the site yet. Paste a share link above to add the first playlist.
                </p>
              )}

              <ul className="mt-5 divide-y divide-gold-400/15 border-y border-gold-400/15">
                {settings.map((playlist, index) => (
                  <li key={playlist.id} className="grid gap-4 py-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
                    <div className="min-w-0">
                      <label className="block">
                        <span className="sr-only">Display name for {playlist.playlist_name}</span>
                        <input
                          value={draftNames[playlist.id] ?? playlist.playlist_name}
                          onChange={(event) => setDraftNames((current) => ({ ...current, [playlist.id]: event.target.value }))}
                          maxLength={120}
                          className="w-full max-w-lg border-b border-gold-400/25 bg-transparent py-1 font-serif text-lg text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
                        />
                      </label>
                      <label className="mt-2 block max-w-lg text-xs text-lavender-300">
                        Description
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={draftDescriptions[playlist.id] ?? playlist.description ?? ''}
                          onChange={(event) => setDraftDescriptions((current) => ({ ...current, [playlist.id]: event.target.value }))}
                          className="mt-1 w-full rounded-md border border-gold-400/20 bg-plum-950/40 px-2 py-1.5 text-sm text-ivory-50"
                        />
                      </label>
                      <div className="mt-2 flex flex-wrap gap-2 text-xs text-lavender-300">
                        {playlist.is_active && <span className="rounded-full border border-gold-400/40 px-2 py-0.5">Active</span>}
                        {playlist.is_default && <span className="rounded-full border border-emerald-400/40 px-2 py-0.5">Default</span>}
                        {!playlist.is_enabled && <span className="rounded-full border border-white/20 px-2 py-0.5">Disabled</span>}
                        {playlist.spotify_item_type && playlist.spotify_item_id && (
                          <a
                            href={`https://open.spotify.com/${playlist.spotify_item_type}/${encodeURIComponent(playlist.spotify_item_id)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline underline-offset-2 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
                          >
                            Preview {playlist.spotify_item_type} on Spotify
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" disabled={index === 0 || busyId === playlist.id} onClick={() => void movePlaylist(index, -1)} aria-label={`Move ${playlist.playlist_name} up`} className="rounded-full border border-gold-400/30 px-3 py-2 text-sm text-gold-400 disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                      <button type="button" disabled={index === settings.length - 1 || busyId === playlist.id} onClick={() => void movePlaylist(index, 1)} aria-label={`Move ${playlist.playlist_name} down`} className="rounded-full border border-gold-400/30 px-3 py-2 text-sm text-gold-400 disabled:opacity-35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                      <button type="button" disabled={busyId === playlist.id} onClick={() => void sendUpdate(playlist.id, { playlist_name: draftNames[playlist.id] ?? playlist.playlist_name, description: draftDescriptions[playlist.id] ?? playlist.description ?? '' })} className="rounded-full border border-gold-400/30 px-3 py-2 text-xs text-ivory-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400">Save details</button>
                      <button type="button" disabled={busyId === playlist.id || !playlist.is_enabled || playlist.is_active} aria-pressed={playlist.is_active} onClick={() => void sendUpdate(playlist.id, { is_active: true })} className="rounded-full border border-gold-400/30 px-3 py-2 text-xs text-ivory-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400">Set active</button>
                      <button type="button" disabled={busyId === playlist.id || !playlist.is_enabled || playlist.is_default} aria-pressed={playlist.is_default} onClick={() => void sendUpdate(playlist.id, { is_default: true })} className="rounded-full border border-emerald-400/30 px-3 py-2 text-xs text-ivory-50 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400">Set default</button>
                      <button type="button" disabled={busyId === playlist.id} onClick={() => void sendUpdate(playlist.id, { is_enabled: !playlist.is_enabled })} aria-pressed={playlist.is_enabled} className="rounded-full border border-white/20 px-3 py-2 text-xs text-lavender-300 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400">{playlist.is_enabled ? 'Disable' : 'Enable'}</button>
                      <button type="button" disabled={busyId === playlist.id} onClick={() => void removePlaylist(playlist)} className="rounded-full border border-pink-200/25 px-3 py-2 text-xs text-pink-100 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400">Remove</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="spotify-library-heading" className="mt-12">
              <h2 id="spotify-library-heading" className="font-serif text-2xl">Your Spotify library</h2>
              <p className="mt-1 text-sm text-lavender-300">Optional: pick from playlists Spotify returns for this account. Prefer a share link if the library is empty.</p>
              {spotifyLibraryError && (
                <div className="mt-4 rounded-lg border border-gold-400/20 bg-plum-900/70 p-4 text-sm text-lavender-200">
                  <p role="status">{spotifyLibraryError}</p>
                  <a href="/api/spotify/authorize" className="mt-3 inline-flex rounded-full bg-gold-400 px-4 py-2 text-xs font-semibold text-plum-900">
                    Connect Spotify (optional)
                  </a>
                  <button type="button" onClick={() => void loadSettings()} className="mt-3 rounded-full border border-pink-100/35 px-4 py-2 text-xs">
                    Retry Spotify library
                  </button>
                </div>
              )}
              {!spotifyLibraryError && availablePlaylists.length === 0 ? (
                <p className="mt-5 text-sm text-lavender-300">
                  {spotifyPlaylists.length === 0
                    ? 'Spotify did not return any library playlists. Use the share link form above instead.'
                    : 'Every playlist available to this account is already on the site.'}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-gold-400/15 border-y border-gold-400/15">
                  {availablePlaylists.map((playlist) => (
                    <li key={playlist.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ivory-50">{playlist.name}</p>
                        <p className="mt-1 text-xs text-lavender-300">{playlist.tracks.total} tracks</p>
                      </div>
                      <button type="button" disabled={busyId === playlist.id} onClick={() => void addPlaylist(playlist)} className="rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-plum-900 transition hover:bg-[#e8d4a2] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                        Add to site
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <PlayerCustomizationPanel />
          </>
        )}
      </div>
    </main>
  )
}
