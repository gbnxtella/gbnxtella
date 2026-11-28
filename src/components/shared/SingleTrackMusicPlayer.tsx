'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  DEFAULT_PLAYER_CUSTOMIZATION,
  parsePlayerCustomizationSettings,
} from '@/lib/player-customization'
import type { PlayerAnimationStyle, PlayerCustomizationSettings } from '@/types/settings'
import playerMotion from './MusicPlayerMotion.module.css'

type Visibility = 'expanded' | 'minimized' | 'hidden'
type PlayerIssue = 'settings' | 'auth' | 'scope' | 'premium' | 'sdk' | 'track' | 'playback' | null
type VisibilityChange = 'initial' | 'notification' | 'auto-collapse' | 'manual-expand' | 'manual-collapse' | 'hide'

interface PlayerSettings {
  enabled: boolean
  defaultVolume: number
  autoNext: boolean
  randomSelection: boolean
  defaultVisibility: Visibility
  customization: PlayerCustomizationSettings
}

interface MusicTrack {
  spotify_id: string
  name: string
  artist: string
  album: string
  duration_ms: number
  image_url: string | null
  external_urls: { spotify: string }
}

interface TrackSelection {
  track: MusicTrack | null
  playlist_uri: string | null
  playlist_url: string | null
  playback_mode: 'track' | 'context'
}

interface SpotifyPlaybackTrack {
  id: string | null
  uri: string
  name: string
  duration_ms: number
  artists: Array<{ name: string }>
  album: { name: string; images: Array<{ url: string }> }
}

interface SpotifyPlaybackState {
  paused: boolean
  position: number
  duration: number
  track_window: { current_track: SpotifyPlaybackTrack }
  context?: { uri?: string | null } | null
}

interface SpotifyPlayer {
  addListener(event: string, callback: (payload: unknown) => void): boolean
  connect(): Promise<boolean>
  disconnect(): void
  activateElement(): Promise<void>
  getCurrentState(): Promise<SpotifyPlaybackState | null>
  pause(): Promise<void>
  setVolume(volume: number): Promise<void>
  togglePlay(): Promise<void>
  nextTrack(): Promise<void>
  previousTrack(): Promise<void>
  seek(position: number): Promise<void>
}

declare global {
  interface Window {
    Spotify?: { Player: new (options: Record<string, unknown>) => SpotifyPlayer }
    onSpotifyWebPlaybackSDKReady?: () => void
  }
}

const VOLUME_STORAGE_KEY = 'ella-spotify-player-volume'
const RECENT_TRACK_LIMIT = 12

let sdkPromise: Promise<void> | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseSettings(value: unknown): PlayerSettings | null {
  if (!isRecord(value)) return null
  const visibility = value.defaultVisibility
  const customization = parsePlayerCustomizationSettings(value.customization)
  if (
    typeof value.enabled !== 'boolean' ||
    typeof value.defaultVolume !== 'number' ||
    !Number.isFinite(value.defaultVolume) ||
    typeof value.autoNext !== 'boolean' ||
    typeof value.randomSelection !== 'boolean' ||
    !customization ||
    (visibility !== 'expanded' && visibility !== 'minimized' && visibility !== 'hidden')
  ) return null

  return {
    enabled: value.enabled,
    defaultVolume: Math.min(100, Math.max(0, value.defaultVolume)),
    autoNext: value.autoNext,
    randomSelection: value.randomSelection,
    defaultVisibility: visibility,
    customization,
  }
}

function parseTrack(value: unknown): TrackSelection | null {
  if (
    !isRecord(value) ||
    (value.playlist_uri !== null && typeof value.playlist_uri !== 'string')
  ) return null
  const playlistUri = typeof value.playlist_uri === 'string' ? value.playlist_uri : null
  const playlistUrl = typeof value.playlist_url === 'string' ? value.playlist_url : null
  if (value.track === null) {
    if (value.playback_mode !== 'context' || !playlistUri) return null
    return {
      track: null,
      playlist_uri: playlistUri,
      playlist_url: playlistUrl,
      playback_mode: 'context',
    }
  }
  if (!isRecord(value.track)) return null
  const rawTrack = value.track
  const urls = isRecord(rawTrack.external_urls) ? rawTrack.external_urls : null
  if (
    typeof rawTrack.spotify_id !== 'string' ||
    typeof rawTrack.name !== 'string' ||
    typeof rawTrack.artist !== 'string' ||
    typeof rawTrack.album !== 'string' ||
    typeof rawTrack.duration_ms !== 'number' ||
    (rawTrack.image_url !== null && typeof rawTrack.image_url !== 'string') ||
    !urls ||
    typeof urls.spotify !== 'string'
  ) return null

  return {
    track: {
      spotify_id: rawTrack.spotify_id,
      name: rawTrack.name,
      artist: rawTrack.artist,
      album: rawTrack.album,
      duration_ms: rawTrack.duration_ms,
      image_url: rawTrack.image_url,
      external_urls: { spotify: urls.spotify },
    },
    playlist_uri: playlistUri,
    playlist_url: playlistUrl,
    playback_mode: value.playback_mode === 'context' && playlistUri ? 'context' : 'track',
  }
}

function loadSpotifySdk(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('Spotify playback is only available in a browser.'))
  if (window.Spotify) return Promise.resolve()
  if (sdkPromise) return sdkPromise

  sdkPromise = new Promise<void>((resolve, reject) => {
    const script = document.querySelector<HTMLScriptElement>('script[data-spotify-web-playback-sdk]')
      ?? document.createElement('script')
    let timeout = 0

    const previousReady = window.onSpotifyWebPlaybackSDKReady
    window.onSpotifyWebPlaybackSDKReady = () => {
      previousReady?.()
      window.clearTimeout(timeout)
      resolve()
    }

    if (!script.src) {
      script.src = 'https://sdk.scdn.co/spotify-player.js'
      script.async = true
      script.dataset.spotifyWebPlaybackSdk = 'true'
      script.onerror = () => {
        window.clearTimeout(timeout)
        reject(new Error('Spotify playback could not be loaded.'))
      }
      document.head.appendChild(script)
    }

    timeout = window.setTimeout(() => reject(new Error('Spotify playback took too long to load.')), 15000)
  }).catch((error: unknown) => {
    sdkPromise = null
    throw error
  })

  return sdkPromise
}

function spotifyLink(uri: string, fallback: string): string {
  if (uri.startsWith('https://')) return uri
  const match = uri.match(/^spotify:(playlist|album|track|show|episode):([A-Za-z0-9]+)$/)
  return match ? `https://open.spotify.com/${match[1]}/${match[2]}` : fallback
}

function formatTime(milliseconds: number): string {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`
}

function hexToRgba(hex: string, opacity: number): string {
  const value = hex.slice(1)
  const red = Number.parseInt(value.slice(0, 2), 16)
  const green = Number.parseInt(value.slice(2, 4), 16)
  const blue = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${Math.min(100, Math.max(0, opacity)) / 100})`
}

function animationClass(style: PlayerAnimationStyle, entering: boolean): string {
  if (!entering) {
    if (style === 'slide') return playerMotion.exitSlide
    if (style === 'scale') return playerMotion.exitScale
    return playerMotion.exitFade
  }
  if (style === 'slide') return playerMotion.slide
  if (style === 'scale') return playerMotion.scale
  return playerMotion.fade
}

function playerPositionClass(position: PlayerCustomizationSettings['position']): string {
  return position === 'bottom-left' ? 'left-4' : 'right-4'
}

function isIosDevice(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function spotifyTrackFromState(track: SpotifyPlaybackTrack): MusicTrack | null {
  if (!track.id || typeof track.name !== 'string') return null
  return {
    spotify_id: track.id,
    name: track.name,
    artist: track.artists.map((artist) => artist.name).join(', '),
    album: track.album.name,
    duration_ms: track.duration_ms,
    image_url: track.album.images[0]?.url ?? null,
    external_urls: { spotify: `https://open.spotify.com/track/${track.id}` },
  }
}

function isPlaybackState(value: unknown): value is SpotifyPlaybackState {
  if (!isRecord(value) || typeof value.paused !== 'boolean' || typeof value.position !== 'number' || typeof value.duration !== 'number') {
    return false
  }
  if (!isRecord(value.track_window) || !isRecord(value.track_window.current_track)) return false
  const track = value.track_window.current_track
  return (
    typeof track.uri === 'string' &&
    typeof track.name === 'string' &&
    typeof track.duration_ms === 'number' &&
    Array.isArray(track.artists) &&
    isRecord(track.album) &&
    Array.isArray(track.album.images)
  )
}

export function SingleTrackMusicPlayer() {
  const [settings, setSettings] = useState<PlayerSettings | null>(null)
  const [selection, setSelection] = useState<TrackSelection | null>(null)
  const [playbackState, setPlaybackState] = useState<SpotifyPlaybackState | null>(null)
  const [volume, setVolume] = useState(50)
  const [isIos, setIsIos] = useState(false)
  const [isPlayerReady, setIsPlayerReady] = useState(false)
  const [visibility, setVisibility] = useState<Visibility>('expanded')
  const [visibilityChange, setVisibilityChange] = useState<VisibilityChange>('initial')
  const [issue, setIssue] = useState<PlayerIssue>(null)
  const [message, setMessage] = useState('Preparing your music…')
  const [busy, setBusy] = useState(false)
  const [settingsRetry, setSettingsRetry] = useState(0)
  const [trackRetry, setTrackRetry] = useState(0)
  const [playbackCommandPending, setPlaybackCommandPending] = useState(false)
  const pathname = usePathname()

  const playerRef = useRef<SpotifyPlayer | null>(null)
  const deviceIdRef = useRef('')
  const tokenRef = useRef<{ value: string; expiresAt: number } | null>(null)
  const trackRef = useRef<MusicTrack | null>(null)
  const selectionRef = useRef<TrackSelection | null>(null)
  const settingsRef = useRef<PlayerSettings | null>(null)
  const recentTrackIdsRef = useRef<string[]>([])
  const endedTrackRef = useRef('')
  const lastPlaybackTrackIdRef = useRef('')
  const pendingTrackRef = useRef(false)
  const volumeRef = useRef(70)
  const isIosRef = useRef(false)
  const userVolumeRef = useRef(false)
  const userVisibilityRef = useRef(false)
  const mountedRef = useRef(false)
  const cleanupTimerRef = useRef<number | null>(null)
  const playerReadyRef = useRef(false)
  const nextTrackHandlerRef = useRef<(startPlayback: boolean) => Promise<void>>(async () => {})
  const playbackStartHandlerRef = useRef<() => Promise<void>>(async () => {})
  const firstInteractionStartedRef = useRef(false)
  const previousPathRef = useRef(pathname)
  const notifiedTrackIdRef = useRef('')
  const notificationTimerRef = useRef<number | null>(null)

  const track = selection?.track ?? null
  trackRef.current = track
  selectionRef.current = selection
  settingsRef.current = settings
  volumeRef.current = volume

  const updateSelection = useCallback((next: TrackSelection | null) => {
    selectionRef.current = next
    trackRef.current = next?.track ?? null
    setSelection(next)
  }, [])

  const requestToken = useCallback(async (forceRefresh = false): Promise<string> => {
    const cached = tokenRef.current
    if (!forceRefresh && cached && cached.expiresAt > Date.now() + 30000) return cached.value

    const response = await fetch('/api/spotify/playback-token', {
      cache: 'no-store',
      credentials: 'same-origin',
    })
    if (response.status === 401) {
      if (mountedRef.current) {
        setIssue('auth')
        setMessage('Spotify playback needs to be reconnected in Admin Settings.')
      }
      throw new Error('The site owner needs to connect Spotify.')
    }
    if (response.status === 403) {
      if (mountedRef.current) {
        setIssue('scope')
        setMessage('Spotify playback permission is missing. Reconnect Spotify from Music Settings.')
      }
      throw new Error('Spotify playback permission is missing.')
    }
    if (!response.ok) throw new Error('Spotify could not provide a playback token.')

    const payload: unknown = await response.json()
    if (
      !isRecord(payload) ||
      typeof payload.access_token !== 'string' ||
      typeof payload.expires_in !== 'number'
    ) throw new Error('Spotify returned an invalid playback token.')

    tokenRef.current = {
      value: payload.access_token,
      expiresAt: Date.now() + Math.max(0, payload.expires_in) * 1000,
    }
    return payload.access_token
  }, [])

  const loadTrack = useCallback(async (excludeIds: string[]): Promise<TrackSelection> => {
    const currentSettings = settingsRef.current
    const params = new URLSearchParams()
    if (currentSettings?.randomSelection) params.set('random', 'true')
    else params.set('random', 'false')
    if (currentSettings?.randomSelection && excludeIds.length) params.set('exclude', excludeIds.join(','))

    const response = await fetch(`/api/music/track?${params.toString()}`, {
      cache: 'no-store',
      credentials: 'same-origin',
    })
    if (!response.ok) {
      if (response.status === 404) throw new Error('No playable Spotify track is configured yet.')
      throw new Error('A Spotify track could not be loaded.')
    }
    const parsed = parseTrack(await response.json())
    if (!parsed) throw new Error('The Spotify track settings are incomplete.')
    return parsed
  }, [])

  const sendTrackToSpotify = useCallback(async (selectedSelection: TrackSelection): Promise<void> => {
    const currentSettings = settingsRef.current
    const deviceId = deviceIdRef.current
    if (!playerRef.current || !deviceId || !currentSettings) {
      setMessage('Spotify is still connecting. Try again in a moment.')
      return
    }

    setPlaybackCommandPending(true)
    setIssue(null)
    setMessage('Waiting for Spotify to confirm playback…')
    endedTrackRef.current = ''

    try {
      await playerRef.current.activateElement()
      const accessToken = await requestToken()
      const params = new URLSearchParams({ device_id: deviceId })
      const contextUri = selectedSelection.playlist_uri
      const useContext = Boolean(contextUri) &&
        (!currentSettings.randomSelection || selectedSelection.playback_mode === 'context')
      if (useContext) {
        const shuffleParams = new URLSearchParams({
          state: String(currentSettings.randomSelection),
          device_id: deviceId,
        })
        const shuffleResponse = await fetch(`https://api.spotify.com/v1/me/player/shuffle?${shuffleParams}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${accessToken}` },
        })

        if (shuffleResponse.status === 401) {
          tokenRef.current = null
          setIssue('auth')
          setMessage('Spotify needs to be reconnected by the site owner.')
          return
        }
        if (shuffleResponse.status === 403) {
          setIssue('scope')
          setMessage('Spotify playback permission is missing. Reconnect Spotify from Music Settings.')
          return
        }
        if (!shuffleResponse.ok) throw new Error('Spotify could not set the playlist playback order.')
      }

      const playbackBody = useContext && contextUri
        ? {
            context_uri: contextUri,
            ...(selectedSelection.playback_mode !== 'context' && selectedSelection.track
              ? { offset: { uri: `spotify:track:${selectedSelection.track.spotify_id}` } }
              : {}),
          }
        : selectedSelection.track
          ? { uris: [`spotify:track:${selectedSelection.track.spotify_id}`] }
          : null
      if (!playbackBody) {
        setIssue('track')
        setMessage('Spotify did not return a playable track or playlist.')
        return
      }

      const response = await fetch(`https://api.spotify.com/v1/me/player/play?${params}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(playbackBody),
      })

      if (response.status === 401) {
        tokenRef.current = null
        setIssue('auth')
        setMessage('Spotify needs to be reconnected by the site owner.')
        return
      }
      if (response.status === 403) {
        setIssue('scope')
        setMessage('Spotify playback permission is missing. Reconnect Spotify from Music Settings.')
        return
      }
      if (response.status === 404) {
        setIssue('playback')
        setMessage('Spotify could not find this playback device. Make sure Spotify is available in this browser.')
        return
      }
      if (!response.ok) throw new Error('Spotify did not accept the playback request.')

      setIssue(null)
      setMessage('Waiting for Spotify to confirm playback…')
    } catch (error) {
      if (error instanceof Error && error.message.includes('owner')) return
      if (error instanceof Error && error.message.includes('permission')) return
      setIssue('playback')
      setMessage(error instanceof Error ? error.message : 'Spotify could not start playback.')
    } finally {
      setPlaybackCommandPending(false)
    }
  }, [requestToken])

  const chooseNextTrack = useCallback(async (startPlayback: boolean): Promise<void> => {
    if (pendingTrackRef.current || !settingsRef.current?.randomSelection) return
    pendingTrackRef.current = true
    setBusy(true)
    setIssue(null)

    try {
      const excluded = settingsRef.current?.customization.avoidRepeatingTracks
        ? [...new Set([
            ...recentTrackIdsRef.current,
            ...(trackRef.current ? [trackRef.current.spotify_id] : []),
          ])].slice(-RECENT_TRACK_LIMIT)
        : []
      const next = await loadTrack(excluded)
      updateSelection(next)
      setMessage(startPlayback ? 'Waiting for Spotify to confirm playback…' : 'A song is ready when you are.')
      if (startPlayback) await sendTrackToSpotify(next)
    } catch (error) {
      setIssue('track')
      setMessage(error instanceof Error ? error.message : 'A Spotify track could not be loaded.')
    } finally {
      pendingTrackRef.current = false
      setBusy(false)
    }
  }, [loadTrack, sendTrackToSpotify, updateSelection])

  nextTrackHandlerRef.current = chooseNextTrack

  const handlePlayPause = useCallback(async () => {
    const player = playerRef.current
    if (!player || !playerReadyRef.current) {
      setMessage('Spotify is still connecting. Try again in a moment.')
      return
    }
    firstInteractionStartedRef.current = true

    if (playbackState && !playbackState.paused) {
      setPlaybackCommandPending(true)
      try {
        await player.togglePlay()
        setMessage('Waiting for Spotify to confirm the pause…')
      } catch {
        setIssue('playback')
        setMessage('Spotify could not pause playback.')
      } finally {
        setPlaybackCommandPending(false)
      }
      return
    }

    const selected = selectionRef.current
    const activeTrackId = playbackState?.track_window.current_track.id
    const sameSelectedPlayback = selected?.playback_mode === 'context'
      ? playbackState?.context?.uri === selected.playlist_uri
      : Boolean(selected?.track && selected.track.spotify_id === activeTrackId)

    if (playbackState?.paused && sameSelectedPlayback) {
      setPlaybackCommandPending(true)
      try {
        await player.togglePlay()
        setMessage('Waiting for Spotify to confirm playback…')
      } catch {
        setIssue('playback')
        setMessage('Spotify could not resume playback.')
      } finally {
        setPlaybackCommandPending(false)
      }
      return
    }

    const selectedSelection = selectionRef.current
    if (!selectedSelection) {
      setIssue('track')
      setMessage('There is no playable Spotify track or playlist configured.')
      return
    }
    await sendTrackToSpotify(selectedSelection)
  }, [playbackState, sendTrackToSpotify])

  playbackStartHandlerRef.current = handlePlayPause

  useEffect(() => {
    if (
      !settings?.enabled ||
      settings.customization.playbackStartState !== 'first-interaction' ||
      firstInteractionStartedRef.current
    ) return

    const startOnInteraction = (event: Event) => {
      if (firstInteractionStartedRef.current) return
      if (event.target instanceof Element && event.target.closest('[data-player-ui="true"]')) return
      if (!playerReadyRef.current || !selectionRef.current) return
      firstInteractionStartedRef.current = true
      void playbackStartHandlerRef.current()
    }

    window.addEventListener('pointerdown', startOnInteraction)
    window.addEventListener('keydown', startOnInteraction)
    return () => {
      window.removeEventListener('pointerdown', startOnInteraction)
      window.removeEventListener('keydown', startOnInteraction)
    }
  }, [settings?.customization.playbackStartState, settings?.enabled])

  const handleNext = useCallback(async () => {
    if (!playerRef.current || !playerReadyRef.current) return
    if (
      settingsRef.current?.randomSelection &&
      selectionRef.current?.playback_mode !== 'context'
    ) {
      await nextTrackHandlerRef.current(true)
      return
    }

    setPlaybackCommandPending(true)
    try {
      await playerRef.current.nextTrack()
      setMessage('Waiting for Spotify to confirm the next song…')
    } catch {
      setIssue('playback')
      setMessage('Spotify could not skip to the next song.')
    } finally {
      setPlaybackCommandPending(false)
    }
  }, [])

  const handlePrevious = useCallback(async () => {
    if (!playerRef.current || !playerReadyRef.current) return
    setPlaybackCommandPending(true)
    try {
      await playerRef.current.previousTrack()
      setMessage('Waiting for Spotify to confirm the previous song…')
    } catch {
      setIssue('playback')
      setMessage('Spotify could not return to the previous song.')
    } finally {
      setPlaybackCommandPending(false)
    }
  }, [])

  const handleVolumeChange = useCallback((nextVolume: number) => {
    const safeVolume = Math.min(100, Math.max(0, nextVolume))
    userVolumeRef.current = true
    setVolume(safeVolume)
    void playerRef.current?.setVolume(safeVolume / 100).catch(() => {
      setMessage('Spotify could not change the volume.')
    })
    try {
      if (settingsRef.current?.customization.rememberVolume) {
        window.localStorage.setItem(VOLUME_STORAGE_KEY, String(safeVolume))
      } else {
        window.localStorage.removeItem(VOLUME_STORAGE_KEY)
      }
    } catch {
      setMessage('Volume works for this visit, but could not be saved in this browser.')
    }
  }, [])

  const setPlayerVisibility = useCallback((
    nextVisibility: Visibility,
    change: VisibilityChange = nextVisibility === 'expanded'
      ? 'manual-expand'
      : nextVisibility === 'minimized' ? 'manual-collapse' : 'hide'
  ) => {
    if (notificationTimerRef.current !== null) {
      window.clearTimeout(notificationTimerRef.current)
      notificationTimerRef.current = null
    }
    userVisibilityRef.current = true
    setVisibility(nextVisibility)
    setVisibilityChange(change)
  }, [])

  useEffect(() => {
    mountedRef.current = true
    const iosDevice = isIosDevice()
    isIosRef.current = iosDevice
    setIsIos(iosDevice)
    if (cleanupTimerRef.current !== null) {
      window.clearTimeout(cleanupTimerRef.current)
      cleanupTimerRef.current = null
    }

    let active = true

    async function initialize(): Promise<void> {
      try {
        const settingsResponse = await fetch('/api/music/player-settings', {
          cache: 'no-store',
          credentials: 'same-origin',
        })
        if (!settingsResponse.ok) throw new Error('Music player settings could not be loaded.')
        const parsedSettings = parseSettings(await settingsResponse.json())
        if (!parsedSettings) throw new Error('Music player settings are invalid.')
        if (!active) return

        settingsRef.current = parsedSettings
        setSettings(parsedSettings)
        if (!userVisibilityRef.current) {
          setVisibility(parsedSettings.customization.notificationEnabled
            ? parsedSettings.defaultVisibility
            : 'minimized')
        }

        try {
          const storedVolume = parsedSettings.customization.rememberVolume
            ? window.localStorage.getItem(VOLUME_STORAGE_KEY)
            : null
          if (!parsedSettings.customization.rememberVolume) {
            window.localStorage.removeItem(VOLUME_STORAGE_KEY)
          }
          if (storedVolume !== null) {
            const parsedVolume = Number(storedVolume)
            if (Number.isFinite(parsedVolume)) {
              userVolumeRef.current = true
              const savedVolume = Math.min(100, Math.max(0, parsedVolume))
              volumeRef.current = savedVolume
              setVolume(savedVolume)
            }
          }
        } catch {
          // Use the administrator's default volume when local storage is unavailable.
        }

        if (!parsedSettings.enabled) {
          setMessage('Music playback is currently turned off.')
          return
        }

        const [trackResult, ownerSessionResult] = await Promise.allSettled([
          loadTrack([]),
          fetch('/api/spotify/session', {
            cache: 'no-store',
            credentials: 'same-origin',
          }),
        ])
        if (!active) return

        if (trackResult.status === 'fulfilled') {
          updateSelection(trackResult.value)
          setMessage(trackResult.value.track
            ? 'A song is ready when you are.'
            : 'Playlist ready. Press play to start on Spotify.')
        } else {
          setIssue('track')
          setMessage(trackResult.reason instanceof Error
            ? trackResult.reason.message
            : 'A Spotify track could not be loaded.')
        }

        if (ownerSessionResult.status === 'rejected' || !ownerSessionResult.value.ok) {
          throw new Error('Spotify connection status could not be verified.')
        }
        const ownerSession: unknown = await ownerSessionResult.value.json()
        if (!isRecord(ownerSession) || typeof ownerSession.connected !== 'boolean') {
          throw new Error('Spotify connection status is invalid.')
        }
        if (!ownerSession.connected) {
          setIssue(null)
          setMessage('Music playback is currently unavailable.')
          return
        }

        const [sdkResult] = await Promise.allSettled([loadSpotifySdk()])
        if (!active) return

        if (sdkResult.status === 'rejected' || !window.Spotify) {
          setIssue('sdk')
          setMessage('Spotify’s Web Playback SDK could not be loaded.')
          return
        }
        if (playerRef.current) return

        const player = new window.Spotify.Player({
          name: 'For Ella',
          ...(!iosDevice && {
            volume: (userVolumeRef.current ? volumeRef.current : parsedSettings.defaultVolume) / 100,
          }),
          getOAuthToken: (callback: (token: string) => void) => {
            void requestToken().then(callback).catch(() => callback(''))
          },
        })
        playerRef.current = player

        player.addListener('ready', async (payload: unknown) => {
          if (!mountedRef.current) return
          deviceIdRef.current = isRecord(payload) && typeof payload.device_id === 'string'
            ? payload.device_id
            : ''
          playerReadyRef.current = Boolean(deviceIdRef.current)
          setIsPlayerReady(playerReadyRef.current)
          if (!deviceIdRef.current) {
            setIssue('playback')
            setMessage('Spotify connected without a playback device.')
            return
          }

          setIssue(null)
          setMessage('A song is ready when you are.')
          const selectedVolume = userVolumeRef.current ? volumeRef.current : parsedSettings.defaultVolume
          if (!userVolumeRef.current) setVolume(selectedVolume)
          if (!isIosRef.current) {
            try {
              await player.setVolume(selectedVolume / 100)
            } catch {
              setMessage('Spotify is ready, but could not apply the selected volume.')
            }
          }

          try {
            const currentState = await player.getCurrentState()
            if (currentState && mountedRef.current) setPlaybackState(currentState)
          } catch {
            // The player state listener will provide state when Spotify is ready.
          }
        })
        player.addListener('not_ready', () => {
          playerReadyRef.current = false
          setIsPlayerReady(false)
          deviceIdRef.current = ''
          if (mountedRef.current) {
            setIssue('playback')
            setMessage('Spotify playback disconnected. Reconnect the player and try again.')
          }
        })
        player.addListener('player_state_changed', (payload: unknown) => {
          if (!mountedRef.current || !isPlaybackState(payload)) return
          const state = payload
          setPlaybackState(state)
          const currentTrack = state.track_window?.current_track
          const currentId = currentTrack?.id
          if (currentId) {
            if (lastPlaybackTrackIdRef.current !== currentId) {
              lastPlaybackTrackIdRef.current = currentId
              endedTrackRef.current = ''
            }
            recentTrackIdsRef.current = [
              currentId,
              ...recentTrackIdsRef.current.filter((id) => id !== currentId),
            ].slice(0, RECENT_TRACK_LIMIT)
            const currentSelection = selectionRef.current
            const selectedPlayback = currentSelection?.playback_mode === 'context'
              ? state.context?.uri === currentSelection.playlist_uri
              : currentSelection?.track?.spotify_id === currentId ||
                state.context?.uri === currentSelection?.playlist_uri
            if (selectedPlayback && trackRef.current?.spotify_id !== currentId) {
              const actualTrack = spotifyTrackFromState(currentTrack)
              if (actualTrack) {
                updateSelection(currentSelection
                  ? { ...currentSelection, track: actualTrack }
                  : {
                      track: actualTrack,
                      playlist_uri: '',
                      playlist_url: actualTrack.external_urls.spotify,
                      playback_mode: 'context',
                    })
              }
            }
          }

          if (!state.paused) {
            setIssue(null)
            setPlaybackCommandPending(false)
            setMessage('Playing on this device.')
          } else if (state.position >= state.duration - 1200 && currentId) {
            if (
              settingsRef.current?.randomSelection &&
              settingsRef.current.autoNext &&
              selectionRef.current?.playback_mode !== 'context' &&
              endedTrackRef.current !== currentId
            ) {
              endedTrackRef.current = currentId
              void nextTrackHandlerRef.current(true)
            } else {
              setMessage('Playback is paused.')
            }
          } else {
            setPlaybackCommandPending(false)
            setMessage('Playback is paused.')
          }
        })

        player.addListener('initialization_error', () => {
          if (!mountedRef.current) return
          setIssue('sdk')
          setMessage('Spotify Web Playback is unavailable in this browser.')
        })
        player.addListener('authentication_error', () => {
          if (!mountedRef.current) return
          setIssue('auth')
          setMessage('Spotify authentication failed. Reconnect the site owner’s account.')
        })
        player.addListener('account_error', () => {
          if (!mountedRef.current) return
          setIssue('premium')
          setMessage('Spotify Premium is required for in-browser playback.')
        })
        player.addListener('playback_error', () => {
          if (!mountedRef.current) return
          setIssue('playback')
          setMessage('Spotify could not play this song. Try again or open it in Spotify.')
        })

        const connected = await player.connect()
        if (!connected && active) {
          setIssue('playback')
          setMessage('Spotify could not connect to this browser as a playback device.')
        }
      } catch (error) {
        if (!active) return
        setIssue('settings')
        setMessage(error instanceof Error ? error.message : 'Music player settings could not be loaded.')
      }
    }

    void initialize()
    return () => {
      active = false
      mountedRef.current = false
      cleanupTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) return
        playerRef.current?.disconnect()
        playerRef.current = null
        playerReadyRef.current = false
        setIsPlayerReady(false)
        deviceIdRef.current = ''
        cleanupTimerRef.current = null
      }, 0)
    }
  }, [loadTrack, requestToken, settingsRetry, updateSelection])

  useEffect(() => {
    if (!settings?.enabled || trackRetry === 0) return
    if (settings.randomSelection) {
      void chooseNextTrack(false)
      return
    }

    setBusy(true)
    void loadTrack([]).then((next) => {
      updateSelection(next)
      setIssue(null)
      setMessage(next.track
        ? 'A song is ready when you are.'
        : 'Playlist ready. Press play to start on Spotify.')
    }).catch((error: unknown) => {
      setIssue('track')
      setMessage(error instanceof Error ? error.message : 'A Spotify track could not be loaded.')
    }).finally(() => setBusy(false))
  }, [chooseNextTrack, loadTrack, settings, trackRetry, updateSelection])

  const hasActivePlayback = Boolean(playbackState && !playbackState.paused)

  useEffect(() => {
    if (!hasActivePlayback || !playerRef.current) return
    const timer = window.setInterval(() => {
      void playerRef.current?.getCurrentState().then((state) => {
        if (!state || !mountedRef.current) return
        setPlaybackState(state)
        const currentId = state.track_window.current_track.id
        if (
          !state.paused &&
          settingsRef.current?.autoNext === false &&
          selectionRef.current?.playback_mode === 'context' &&
          currentId &&
          state.position >= state.duration - 700 &&
          endedTrackRef.current !== currentId
        ) {
          endedTrackRef.current = currentId
          void playerRef.current?.pause()
        }
      })
    }, 500)
    return () => window.clearInterval(timer)
  }, [hasActivePlayback])

  const currentTrack = playbackState?.track_window?.current_track
  const isPlaying = Boolean(playbackState && !playbackState.paused && currentTrack)
  const customization = settings?.customization ?? DEFAULT_PLAYER_CUSTOMIZATION
  const minimized = visibility === 'minimized'
  const compact = visibility !== 'expanded'
  const isNotification = visibilityChange === 'notification'
  const expandedBackgroundColor = isNotification
    ? customization.notificationBackgroundColor
    : customization.backgroundColor
  const expandedTextColor = isNotification
    ? customization.notificationTextColor
    : customization.textColor
  const playerStyle: CSSProperties = {
    backgroundColor: hexToRgba(
      compact ? customization.collapsedBackgroundColor : expandedBackgroundColor,
      customization.opacity
    ),
    borderColor: `${compact ? customization.collapsedAccentColor : customization.accentColor}55`,
    borderRadius: `${customization.borderRadius}px`,
    boxShadow: `0 18px 56px rgba(13, 7, 18, ${customization.shadowIntensity / 100})`,
    color: compact ? customization.textColor : expandedTextColor,
    transitionDuration: `${customization.animationSpeed}ms`,
    width: `min(calc(100vw - 2rem), ${compact ? customization.collapsedSize : customization.playerWidth}px)`,
  }
  const activePosition = isNotification ? customization.notificationPosition : customization.position
  const collapsedAnimationStyle = visibilityChange === 'auto-collapse'
    ? customization.notificationExitAnimation
    : customization.collapsedAnimation
  const expandedAnimationStyle = visibilityChange === 'manual-expand'
    ? customization.animationStyle
    : customization.notificationEntranceAnimation
  const duration = playbackState?.duration || track?.duration_ms || 0
  const position = Math.min(playbackState?.position ?? 0, duration)

  useEffect(() => {
    if (previousPathRef.current === pathname) return
    previousPathRef.current = pathname
    if (settings?.customization.continueOnNavigation || !isPlaying) return
    void playerRef.current?.pause().catch(() => {
      setIssue('playback')
      setMessage('Spotify could not pause playback after navigation.')
    })
  }, [isPlaying, pathname, settings?.customization.continueOnNavigation])

  useEffect(() => {
    const trackId = isPlaying ? currentTrack?.id : null
    if (!trackId || trackId === notifiedTrackIdRef.current) return
    notifiedTrackIdRef.current = trackId
    const customization = settings?.customization
    if (!customization?.notificationEnabled) return

    setVisibility('expanded')
    setVisibilityChange('notification')
    if (!customization.autoCollapseAfterNewTrack) return

    const timer = window.setTimeout(
      () => {
        notificationTimerRef.current = null
        setVisibility('minimized')
        setVisibilityChange('auto-collapse')
      },
      customization.notificationDurationSeconds * 1000
    )
    notificationTimerRef.current = timer
    return () => {
      window.clearTimeout(timer)
      if (notificationTimerRef.current === timer) notificationTimerRef.current = null
    }
  }, [currentTrack?.id, isPlaying, settings?.customization])

  const playlistHref = selection
    ? selection.playlist_url
      ?? (selection.playlist_uri
        ? spotifyLink(selection.playlist_uri, track?.external_urls.spotify ?? 'https://open.spotify.com/')
        : track?.external_urls.spotify ?? null)
    : null
  const hasPlayableSelection = Boolean(selection?.playlist_uri || selection?.track)
  const showAdminLink = issue === 'auth' || issue === 'scope'
  const playPauseButton = (
    <button
      type="button"
      onClick={() => void handlePlayPause()}
      disabled={!hasPlayableSelection || !playerReadyRef.current || playbackCommandPending}
      aria-label={isPlaying ? 'Pause playback' : track ? 'Play selected song' : 'Play playlist'}
      style={{
        backgroundColor: compact ? customization.collapsedAccentColor : customization.accentColor,
        color: compact ? customization.collapsedBackgroundColor : customization.textColor,
        width: customization.collapsedIconSize * 2.5,
        height: customization.collapsedIconSize * 2.5,
      }}
      data-player-play-toggle="true"
      className="flex shrink-0 items-center justify-center rounded-full transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8d4a2] motion-reduce:transition-none"
    >
      {isPlaying ? <Pause aria-hidden="true" size={18} fill="currentColor" /> : <Play aria-hidden="true" size={18} fill="currentColor" />}
    </button>
  )

  if (!settings) {
    return (
      <aside
        aria-label="Spotify music player"
        data-player-ui="true"
        className="fixed bottom-4 left-4 z-40 w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-[#d6b56d]/25 bg-[#24152f]/95 p-4 text-sm text-[#fff7ed] shadow-[0_16px_48px_rgba(13,7,18,.38)] backdrop-blur-xl"
      >
        <div className="flex items-center gap-3">
          <Music2 aria-hidden="true" className="shrink-0 text-[#d6b56d]" size={20} />
          <p role="status" aria-live="polite" className="min-w-0 flex-1 text-[#c9b6e4]">{message}</p>
          {issue === 'settings' && (
            <button
              type="button"
              onClick={() => setSettingsRetry((value) => value + 1)}
              className="min-h-11 rounded-full border border-[#d6b56d]/40 px-4 text-xs text-[#e8d4a2] hover:bg-[#d6b56d]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8d4a2]"
            >
              Retry
            </button>
          )}
        </div>
      </aside>
    )
  }

  if (!settings.enabled) {
    return (
      <aside
        aria-label="Spotify music player"
        className="fixed bottom-4 left-4 z-40 w-[min(26rem,calc(100vw-2rem))] rounded-2xl border border-[#d6b56d]/25 bg-[#24152f]/95 p-4 text-sm text-[#c9b6e4] shadow-[0_16px_48px_rgba(13,7,18,.38)] backdrop-blur-xl"
      >
        <div className="flex items-center gap-3">
          <Music2 aria-hidden="true" className="shrink-0 text-[#d6b56d]" size={20} />
          <p role="status">{message}</p>
        </div>
      </aside>
    )
  }

  if (visibility === 'hidden') {
    return (
      <aside
        aria-label="Spotify music player"
        data-player-ui="true"
        className={`fixed bottom-4 ${playerPositionClass(customization.position)} z-40 flex max-w-[calc(100vw-2rem)] items-center gap-2 border border-[#d6b56d]/30 p-2 text-[#fff7ed] backdrop-blur-xl ${playerMotion.shell}`}
        style={playerStyle}
      >
        <button
          type="button"
          onClick={() => setPlayerVisibility('expanded')}
          aria-label="Restore music player"
          className="flex min-h-11 items-center gap-2 rounded-full px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8d4a2]"
        >
          <ChevronUp aria-hidden="true" size={customization.collapsedIconSize} />
          <span>Show music</span>
        </button>
      </aside>
    )
  }

  const trackTitle = currentTrack?.name ?? track?.name ?? (selection ? 'Spotify playlist' : 'Music for you')
  const trackArtist = currentTrack?.artists?.map((artist) => artist.name).join(', ')
    ?? track?.artist
    ?? (selection ? 'Playlist playback' : 'Spotify')
  const artworkUrl = currentTrack?.album.images[0]?.url ?? track?.image_url
  const volumeControl = isPlayerReady ? (
    <div className="flex min-w-0 items-center gap-2">
      {volume === 0 ? <VolumeX aria-hidden="true" size={16} /> : <Volume2 aria-hidden="true" size={16} />}
      {isIos ? (
        <p className="max-w-32 text-[0.65rem] leading-tight" role="note">Use your device’s physical volume controls.</p>
      ) : (
        <input
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(event) => handleVolumeChange(Number(event.currentTarget.value))}
          aria-label="Spotify playback volume"
          className="h-1 min-w-0 flex-1 cursor-pointer"
          style={{ accentColor: customization.collapsedAccentColor }}
        />
      )}
    </div>
  ) : null

  return (
    <aside
      aria-label="Spotify music player"
      data-player-ui="true"
      className={`fixed bottom-4 ${playerPositionClass(activePosition)} z-40 overflow-hidden border backdrop-blur-xl ${playerMotion.shell}`}
      style={{ ...playerStyle, borderStyle: 'solid', borderWidth: 1 }}
    >
      {minimized ? (
        <div
          className={`flex items-center gap-2 p-2 ${playerMotion.notification} ${animationClass(collapsedAnimationStyle, visibilityChange !== 'auto-collapse')}`}
          style={{ animationDuration: `${customization.animationSpeed}ms` }}
        >
          {customization.collapsedShowVolume && isPlayerReady && volumeControl}
          {customization.collapsedShowPlayPause && isPlayerReady && playPauseButton}
          <button
            type="button"
            onClick={() => setPlayerVisibility('expanded')}
            aria-label="Show current song information"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ color: customization.collapsedAccentColor }}
          >
            <ChevronUp aria-hidden="true" size={customization.collapsedIconSize} />
          </button>
        </div>
      ) : (
        <div
          key={currentTrack?.id ?? track?.spotify_id ?? 'player'}
          className={`${playerMotion.notification} ${animationClass(expandedAnimationStyle, true)}`}
          style={{
            animationDuration: `${customization.animationSpeed}ms`,
            backgroundColor: hexToRgba(expandedBackgroundColor, customization.opacity),
            color: expandedTextColor,
          }}
        >
          <div className="flex items-center gap-3 p-4 pb-3">
            {customization.notificationShowArtwork && (
              <div
                className="relative shrink-0 overflow-hidden bg-[#35204f]"
                style={{
                  width: customization.artworkSize,
                  height: customization.artworkSize,
                  borderRadius: `${Math.max(8, customization.borderRadius / 2)}px`,
                }}
              >
                {artworkUrl ? (
                  <Image src={artworkUrl} alt="" fill sizes={`${customization.artworkSize}px`} unoptimized className="object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center" style={{ color: customization.accentColor }}>
                    <Music2 aria-hidden="true" size={Math.round(customization.artworkSize / 2.5)} />
                  </div>
                )}
              </div>
            )}

            <div className="min-w-0 flex-1">
              {customization.notificationShowTitle && (
                <p className="truncate font-serif text-base leading-tight">{trackTitle}</p>
              )}
              {customization.notificationShowArtist && (
                <p className="mt-1 truncate text-xs leading-tight opacity-80">{trackArtist}</p>
              )}
              <p role="status" aria-live="polite" className="mt-1.5 truncate text-[0.68rem] leading-tight opacity-70">
                {message}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {playPauseButton}
              <button
                type="button"
                onClick={() => setPlayerVisibility('minimized')}
                aria-label="Minimize music player"
                className="grid h-10 w-9 place-items-center rounded-full opacity-80 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <ChevronDown aria-hidden="true" size={customization.collapsedIconSize} />
              </button>
            </div>
          </div>

          <div className="px-4 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-9 text-right text-[0.65rem] tabular-nums opacity-75">{formatTime(position)}</span>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                value={position}
                disabled={!playbackState || duration === 0}
                onChange={(event) => {
                  const nextPosition = Number(event.currentTarget.value)
                  void playerRef.current?.seek(nextPosition).catch(() => setMessage('Spotify could not seek in this song.'))
                }}
                aria-label="Seek through the current song"
                className="h-1 min-w-0 flex-1 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                style={{ accentColor: customization.accentColor }}
              />
              <span className="w-9 text-[0.65rem] tabular-nums opacity-75">{formatTime(duration)}</span>
            </div>

            <div className="mt-1 flex items-center justify-between gap-3">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handlePrevious()}
                  disabled={!playerReadyRef.current || playbackCommandPending}
                  aria-label="Play previous song"
                  className="grid h-11 w-11 place-items-center rounded-full opacity-90 hover:bg-white/10 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <SkipBack aria-hidden="true" size={customization.collapsedIconSize} fill="currentColor" />
                </button>
                {customization.showNextRandom && (
                  <button
                    type="button"
                    onClick={() => void handleNext()}
                    disabled={!playerReadyRef.current || busy || playbackCommandPending}
                    aria-label="Play next random song"
                    className="grid h-11 w-11 place-items-center rounded-full opacity-90 hover:bg-white/10 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <SkipForward aria-hidden="true" size={customization.collapsedIconSize} fill="currentColor" />
                  </button>
                )}
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
                {volumeControl}
                {playlistHref && (
                  <a
                    href={playlistHref}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open playlist in Spotify"
                    title="Open playlist in Spotify"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full opacity-90 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <ExternalLink aria-hidden="true" size={17} />
                  </a>
                )}
              </div>
            </div>

            {(showAdminLink || issue === 'premium' || issue === 'sdk' || issue === 'playback' || issue === 'track') && (
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-white/10 pt-2">
                <p className="min-w-0 text-xs opacity-80">
                  {issue === 'premium' && 'Spotify Premium is required for Web Playback.'}
                  {issue === 'sdk' && 'Web Playback is unavailable in this browser.'}
                  {(issue === 'playback' || issue === 'track' || showAdminLink) && message}
                </p>
                {showAdminLink && (
                  <a
                    href="/admin/music"
                    className="min-h-11 shrink-0 rounded-full border px-3 py-2 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={{ borderColor: `${customization.accentColor}66`, color: customization.accentColor }}
                  >
                    Connect Spotify
                  </a>
                )}
                {issue === 'track' && (
                  <button
                    type="button"
                    onClick={() => setTrackRetry((value) => value + 1)}
                    className="min-h-11 shrink-0 rounded-full border px-3 py-2 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                    style={{ borderColor: `${customization.accentColor}66`, color: customization.accentColor }}
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            {customization.visitorCanHide && (
              <div className="mt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPlayerVisibility('hidden')}
                  aria-label="Hide music player"
                  className="min-h-9 rounded-full px-3 text-xs opacity-75 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  Hide player
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  )
}
