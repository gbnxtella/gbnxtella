'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  DEFAULT_PLAYER_CUSTOMIZATION,
  parsePlayerCustomizationSettings,
} from '@/lib/player-customization'
import type { PlayerCustomizationSettings } from '@/types/settings'
import { getPlayerAppearanceStyle } from '@/lib/player-appearance'
import styles from './LocalMusicPlayer.module.css'

interface LocalTrack {
  filename: string
  publicUrl: string
  type: string
}

type TrackListState = 'loading' | 'ready' | 'error'

const VOLUME_PREFERENCE_KEY = 'ella-local-music-volume'
const SPOTIFY_PLAYLIST_URL =
  'https://open.spotify.com/playlist/0HKWQtt0NWH98Njx0H5Nny?si=2b6cbab1a93b4953'
const PLAYER_SYNC_KEY = 'ella-local-music-state'
const PLAYER_MESSAGE_KEY = 'ella-local-music-message'
const PLAYER_CHANNEL_NAME = 'ella-local-music-player'

interface SharedPlayerState {
  ownerTabId: string | null
  trackUrl: string | null
  currentTime: number
  playing: boolean
  volume: number
  expanded: boolean
  hidden: boolean
  notification: string
  notificationUntil: number
  updatedAt: number
}

type PlayerCommand =
  | { action: 'pause' }
  | { action: 'volume'; value: number }
  | { action: 'expanded'; value: boolean }
  | { action: 'hidden'; value: boolean }

type PlayerMessage =
  | { type: 'state'; from: string; state: SharedPlayerState }
  | { type: 'command'; from: string; command: PlayerCommand }
  | { type: 'hello'; from: string }

function isSharedPlayerState(value: unknown): value is SharedPlayerState {
  return (
    isRecord(value) &&
    (value.ownerTabId === null || typeof value.ownerTabId === 'string') &&
    (value.trackUrl === null ||
      (typeof value.trackUrl === 'string' && value.trackUrl.startsWith('/music/'))) &&
    typeof value.currentTime === 'number' &&
    Number.isFinite(value.currentTime) &&
    value.currentTime >= 0 &&
    typeof value.playing === 'boolean' &&
    typeof value.volume === 'number' &&
    Number.isFinite(value.volume) &&
    value.volume >= 0 &&
    value.volume <= 1 &&
    typeof value.expanded === 'boolean' &&
    typeof value.hidden === 'boolean' &&
    typeof value.notification === 'string' &&
    typeof value.notificationUntil === 'number' &&
    Number.isFinite(value.notificationUntil) &&
    typeof value.updatedAt === 'number' &&
    Number.isFinite(value.updatedAt)
  )
}

function readSharedPlayerState(): SharedPlayerState | null {
  try {
    const stored = window.localStorage.getItem(PLAYER_SYNC_KEY)
    if (!stored) return null
    const parsed: unknown = JSON.parse(stored)
    return isSharedPlayerState(parsed) ? parsed : null
  } catch {
    return null
  }
}

function createTabId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function parsePlayerMessage(value: unknown): PlayerMessage | null {
  if (!isRecord(value) || typeof value.from !== 'string') return null
  if (value.type === 'hello') return { type: 'hello', from: value.from }

  if (value.type === 'state' && isSharedPlayerState(value.state)) {
    return { type: 'state', from: value.from, state: value.state }
  }

  if (value.type !== 'command' || !isRecord(value.command)) return null
  const command = value.command
  if (command.action === 'pause') return { type: 'command', from: value.from, command: { action: 'pause' } }
  if (
    command.action === 'volume' &&
    typeof command.value === 'number' &&
    Number.isFinite(command.value) &&
    command.value >= 0 &&
    command.value <= 1
  ) {
    return { type: 'command', from: value.from, command: { action: 'volume', value: command.value } }
  }
  if (
    (command.action === 'expanded' || command.action === 'hidden') &&
    typeof command.value === 'boolean'
  ) {
    return {
      type: 'command',
      from: value.from,
      command: { action: command.action, value: command.value },
    }
  }

  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseTracks(payload: unknown): LocalTrack[] | null {
  if (!isRecord(payload) || !Array.isArray(payload.tracks)) return null

  return payload.tracks.flatMap((item) => {
    if (
      !isRecord(item) ||
      typeof item.filename !== 'string' ||
      item.filename.length === 0 ||
      typeof item.publicUrl !== 'string' ||
      !item.publicUrl.startsWith('/music/') ||
      item.publicUrl.startsWith('//') ||
      typeof item.type !== 'string' ||
      !item.type.startsWith('audio/')
    ) {
      return []
    }

    return [{ filename: item.filename, publicUrl: item.publicUrl, type: item.type }]
  })
}

function chooseRandomIndex(
  count: number,
  currentIndex: number | null,
  excluded: ReadonlySet<number>
): number | null {
  let candidates = Array.from({ length: count }, (_, index) => index)
    .filter((index) => !excluded.has(index))

  if (candidates.length > 1 && currentIndex !== null) {
    candidates = candidates.filter((index) => index !== currentIndex)
  }

  if (candidates.length === 0) {
    return currentIndex !== null && !excluded.has(currentIndex) ? currentIndex : null
  }

  return candidates[Math.floor(Math.random() * candidates.length)]
}

function errorName(error: unknown): string {
  return error instanceof DOMException ? error.name : ''
}

export function LocalMusicPlayer() {
  const playerId = useId()
  const audioRef = useRef<HTMLAudioElement>(null)
  const tracksRef = useRef<LocalTrack[]>([])
  const currentIndexRef = useRef<number | null>(null)
  const tabIdRef = useRef('')
  const channelRef = useRef<BroadcastChannel | null>(null)
  const sharedStateRef = useRef<SharedPlayerState>({
    ownerTabId: null,
    trackUrl: null,
    currentTime: 0,
    playing: false,
    volume: 0.5,
    expanded: false,
    hidden: false,
    notification: '',
    notificationUntil: 0,
    updatedAt: 0,
  })
  const pendingSharedStateRef = useRef<SharedPlayerState | null>(null)
  const lastProgressBroadcastRef = useRef(0)
  const publishSharedStateRef = useRef<(patch?: Partial<SharedPlayerState>) => void>(() => {})
  const applySharedStateRef = useRef<(state: SharedPlayerState) => void>(() => {})
  const receiveMessageRef = useRef<(message: PlayerMessage) => void>(() => {})
  const handleRemoteCommandRef = useRef<(command: PlayerCommand) => void>(() => {})
  const failedIndexesRef = useRef(new Set<number>())
  const generationRef = useRef(0)
  const handledFailureRef = useRef<number | null>(null)
  const suppressPauseBroadcastRef = useRef(false)
  const autoplayAttemptedRef = useRef(false)
  const autoplayGestureCleanupRef = useRef<(() => void) | null>(null)
  const playTrackRef = useRef<(index: number) => Promise<void>>(async () => {})
  const failTrackRef = useRef<(index: number, generation: number) => void>(() => {})
  const [tracks, setTracks] = useState<LocalTrack[]>([])
  const [selectedTrack, setSelectedTrack] = useState<LocalTrack | null>(null)
  const [listState, setListState] = useState<TrackListState>('loading')
  const [listError, setListError] = useState('')
  const [playing, setPlaying] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [notification, setNotification] = useState('')
  const [notificationVisible, setNotificationVisible] = useState(false)
  const [notificationKey, setNotificationKey] = useState(0)
  const [playbackMessage, setPlaybackMessage] = useState('')
  const [volume, setVolume] = useState(0.5)
  const [preferenceMessage, setPreferenceMessage] = useState('')
  const [reload, setReload] = useState(0)
  const [customization, setCustomization] = useState<PlayerCustomizationSettings>({
    ...DEFAULT_PLAYER_CUSTOMIZATION,
  })
  const [automaticRandomPlayback, setAutomaticRandomPlayback] = useState(true)
  const [playerSettingsLoaded, setPlayerSettingsLoaded] = useState(false)
  const [volumeControlOpen, setVolumeControlOpen] = useState(false)

  const clearAutoplayGestureFallback = useCallback(() => {
    autoplayGestureCleanupRef.current?.()
    autoplayGestureCleanupRef.current = null
  }, [])

  const registerAutoplayGestureFallback = useCallback((index: number) => {
    if (autoplayGestureCleanupRef.current) return

    let handleUserGesture: (event: Event) => void = () => {}
    const cleanup = () => {
      window.removeEventListener('pointerdown', handleUserGesture)
      window.removeEventListener('keydown', handleUserGesture)
    }
    handleUserGesture = (event) => {
      if (!event.isTrusted) return
      if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return
      if (
        event.target instanceof Element &&
        event.target.closest(
          'button[aria-label="Play music"], button[aria-label="Pause music"], button[aria-label="Play next random song"]'
        )
      ) {
        return
      }

      cleanup()
      autoplayGestureCleanupRef.current = null
      void playTrackRef.current(index)
    }

    autoplayGestureCleanupRef.current = cleanup
    window.addEventListener('pointerdown', handleUserGesture)
    window.addEventListener('keydown', handleUserGesture)
  }, [])

  const sendPlayerMessage = useCallback((message: PlayerMessage) => {
    const channel = channelRef.current
    if (channel) {
      channel.postMessage(message)
      return
    }

    try {
      window.localStorage.setItem(
        PLAYER_MESSAGE_KEY,
        JSON.stringify({ ...message, nonce: `${Date.now()}-${Math.random()}` })
      )
    } catch (error) {
      console.error('Unable to synchronize the music player across tabs:', error)
      setPreferenceMessage('Your browser blocked music player synchronization between tabs.')
    }
  }, [])

  const publishSharedState = useCallback((patch: Partial<SharedPlayerState> = {}) => {
    const previous = sharedStateRef.current
    const audio = audioRef.current
    const currentTrack = tracksRef.current[currentIndexRef.current ?? -1]
    const next: SharedPlayerState = {
      ...previous,
      ...patch,
      trackUrl: patch.trackUrl !== undefined ? patch.trackUrl : currentTrack?.publicUrl ?? previous.trackUrl,
      currentTime: patch.currentTime !== undefined
        ? patch.currentTime
        : previous.ownerTabId === tabIdRef.current
          ? audio?.currentTime ?? previous.currentTime
          : previous.currentTime,
      updatedAt: Date.now(),
    }

    sharedStateRef.current = next
    try {
      window.localStorage.setItem(PLAYER_SYNC_KEY, JSON.stringify(next))
    } catch (error) {
      console.error('Unable to save shared music player state:', error)
      setPreferenceMessage('Your browser blocked music player synchronization between tabs.')
    }

    const tabId = tabIdRef.current
    if (tabId) sendPlayerMessage({ type: 'state', from: tabId, state: next })
  }, [sendPlayerMessage])

  const applySharedState = useCallback((state: SharedPlayerState) => {
    if (state.playing && state.ownerTabId !== tabIdRef.current) {
      clearAutoplayGestureFallback()
    }
    const notificationChanged =
      state.notification !== sharedStateRef.current.notification ||
      state.notificationUntil !== sharedStateRef.current.notificationUntil
    if (!tracksRef.current.length) {
      pendingSharedStateRef.current = state
      sharedStateRef.current = state
      setVolume(state.volume)
      setPlaying(state.playing)
      setExpanded(state.expanded)
      setHidden(state.hidden)
      if (notificationChanged) {
        setNotification(state.notification)
        setNotificationVisible(state.notificationUntil > Date.now())
        setNotificationKey((key) => key + 1)
      }
      return
    }

    sharedStateRef.current = state
    pendingSharedStateRef.current = null
    const trackIndex = state.trackUrl
      ? tracksRef.current.findIndex((track) => track.publicUrl === state.trackUrl)
      : -1
    if (trackIndex >= 0) {
      currentIndexRef.current = trackIndex
      setSelectedTrack(tracksRef.current[trackIndex])
    }
    setVolume(state.volume)
    setPlaying(state.playing)
    setExpanded(state.expanded)
    setHidden(state.hidden)
    if (notificationChanged) {
      setNotification(state.notification)
      setNotificationVisible(state.notificationUntil > Date.now())
      setNotificationKey((key) => key + 1)
    } else if (state.notificationUntil <= Date.now()) {
      setNotificationVisible(false)
    }
    const audio = audioRef.current
    if (audio) {
      audio.volume = state.volume
      if (state.ownerTabId !== tabIdRef.current || !state.playing) audio.pause()
    }
  }, [clearAutoplayGestureFallback])

  publishSharedStateRef.current = publishSharedState
  applySharedStateRef.current = applySharedState

  receiveMessageRef.current = (message) => {
    if (message.from === tabIdRef.current) return

    if (message.type === 'hello') {
      if (sharedStateRef.current.ownerTabId === tabIdRef.current) {
        publishSharedStateRef.current()
      }
      return
    }

    if (message.type === 'state') {
      if (message.state.updatedAt < sharedStateRef.current.updatedAt) return
      applySharedStateRef.current(message.state)
      return
    }

    if (sharedStateRef.current.ownerTabId === tabIdRef.current) {
      handleRemoteCommandRef.current(message.command)
    }
  }

  useEffect(() => {
    const tabId = createTabId()
    tabIdRef.current = tabId

    const channel = typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(PLAYER_CHANNEL_NAME)
    channelRef.current = channel
    if (channel) {
      channel.onmessage = (event: MessageEvent<unknown>) => {
        const message = parsePlayerMessage(event.data)
        if (message) receiveMessageRef.current(message)
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key === PLAYER_SYNC_KEY && event.newValue) {
        try {
          const parsed: unknown = JSON.parse(event.newValue)
          if (isSharedPlayerState(parsed)) {
            receiveMessageRef.current({
              type: 'state',
              from: parsed.ownerTabId ?? 'other-tab',
              state: parsed,
            })
          }
        } catch {
          return
        }
      } else if (event.key === PLAYER_MESSAGE_KEY && event.newValue) {
        try {
          const parsed = parsePlayerMessage(JSON.parse(event.newValue))
          if (parsed) receiveMessageRef.current(parsed)
        } catch {
          return
        }
      }
    }

    window.addEventListener('storage', handleStorage)
    const storedState = readSharedPlayerState()
    if (storedState) applySharedStateRef.current(storedState)
    sendPlayerMessage({ type: 'hello', from: tabId })

    const staleOwnerTimer = window.setInterval(() => {
      const state = sharedStateRef.current
      if (
        state.playing &&
        state.ownerTabId !== null &&
        state.ownerTabId !== tabId &&
        Date.now() - state.updatedAt > 5000
      ) {
        publishSharedStateRef.current({
          playing: false,
          ownerTabId: null,
        })
        setPlaybackMessage('Playback stopped in the other tab. Press Play to resume here.')
        const index = currentIndexRef.current
        if (index !== null && !autoplayAttemptedRef.current) {
          autoplayAttemptedRef.current = true
          void playTrackRef.current(index)
        }
      }
    }, 2000)

    const handlePageHide = () => {
      if (sharedStateRef.current.ownerTabId === tabId && sharedStateRef.current.playing) {
        publishSharedStateRef.current({
          playing: false,
          ownerTabId: null,
          currentTime: audioRef.current?.currentTime ?? sharedStateRef.current.currentTime,
        })
      }
    }
    window.addEventListener('pagehide', handlePageHide)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('pagehide', handlePageHide)
      window.clearInterval(staleOwnerTimer)
      channel?.close()
      channelRef.current = null
    }
  }, [sendPlayerMessage])

  useEffect(() => {
    const controller = new AbortController()

    async function loadTracks() {
      setListState('loading')
      setListError('')

      try {
        const response = await fetch('/api/music/local-tracks', {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          const message = isRecord(payload) && typeof payload.error === 'string'
            ? payload.error
            : 'Local music could not be loaded.'
          throw new Error(message)
        }

        const loadedTracks = parseTracks(payload)
        if (!loadedTracks) throw new Error('The local music list is invalid.')

        tracksRef.current = loadedTracks
        failedIndexesRef.current = new Set()
        const sharedState = pendingSharedStateRef.current ?? readSharedPlayerState()
        const sharedIndex = sharedState?.trackUrl
          ? loadedTracks.findIndex((track) => track.publicUrl === sharedState.trackUrl)
          : -1
        const initialIndex = sharedIndex >= 0
          ? sharedIndex
          : chooseRandomIndex(loadedTracks.length, null, new Set())
        currentIndexRef.current = initialIndex
        setTracks(loadedTracks)
        setSelectedTrack(initialIndex === null ? null : loadedTracks[initialIndex])
        if (sharedState && sharedIndex >= 0) {
          applySharedStateRef.current(sharedState)
        } else {
          const nextState: SharedPlayerState = {
            ...(sharedState ?? sharedStateRef.current),
            trackUrl: initialIndex === null ? null : loadedTracks[initialIndex].publicUrl,
            currentTime: 0,
            playing: false,
            ownerTabId: null,
            updatedAt: Date.now(),
          }
          sharedStateRef.current = nextState
          setPlaying(false)
          setVolume(nextState.volume)
          setExpanded(nextState.expanded)
          setHidden(nextState.hidden)
          publishSharedStateRef.current(nextState)
        }
        setListState('ready')
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setTracks([])
        setSelectedTrack(null)
        setListError(error instanceof Error ? error.message : 'Local music could not be loaded.')
        setListState('error')
      }
    }

    void loadTracks()
    return () => controller.abort()
  }, [reload])

  useEffect(() => {
    const controller = new AbortController()

    async function loadPlayerSettings() {
      try {
        const response = await fetch('/api/music/player-settings', {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok || !isRecord(payload)) {
          throw new Error('Saved player settings could not be loaded.')
        }

        const parsedCustomization = parsePlayerCustomizationSettings(payload.customization)
        if (
          !parsedCustomization ||
          typeof payload.automaticRandomPlayback !== 'boolean' ||
          typeof payload.defaultVolume !== 'number' ||
          !Number.isFinite(payload.defaultVolume) ||
          payload.defaultVolume < 0 ||
          payload.defaultVolume > 100
        ) {
          throw new Error('Saved player settings are invalid.')
        }

        setCustomization(parsedCustomization)
        setAutomaticRandomPlayback(payload.automaticRandomPlayback)
        const sharedState = readSharedPlayerState()
        let savedVolume: string | null = null
        if (parsedCustomization.rememberVolume) {
          try {
            savedVolume = window.localStorage.getItem(VOLUME_PREFERENCE_KEY)
          } catch {
            setPreferenceMessage('Your browser blocked saving the volume preference.')
          }
        }
        const parsedSavedVolume = savedVolume === null ? Number.NaN : Number(savedVolume)
        const initialVolume = parsedCustomization.rememberVolume && sharedState
          ? sharedState.volume
          : parsedCustomization.rememberVolume && Number.isFinite(parsedSavedVolume)
            ? Math.min(1, Math.max(0, parsedSavedVolume))
            : payload.defaultVolume / 100
        setVolume(initialVolume)
        sharedStateRef.current.volume = initialVolume
        if (audioRef.current) audioRef.current.volume = initialVolume
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
        console.error('Unable to load public music player settings:', error)
        setPreferenceMessage('Using the default player appearance because saved settings are unavailable.')
      } finally {
        if (!controller.signal.aborted) setPlayerSettingsLoaded(true)
      }
    }

    const handleSettingsUpdated = () => void loadPlayerSettings()
    window.addEventListener('ella-player-settings-updated', handleSettingsUpdated)
    void loadPlayerSettings()
    return () => {
      controller.abort()
      window.removeEventListener('ella-player-settings-updated', handleSettingsUpdated)
    }
  }, [])

  useEffect(() => {
    if (listState !== 'ready' || tracks.length === 0 || autoplayAttemptedRef.current) return
    if (!playerSettingsLoaded || !automaticRandomPlayback) return

    const state = sharedStateRef.current
    if (state.playing && state.ownerTabId !== null) return

    autoplayAttemptedRef.current = true
    const index = currentIndexRef.current
    if (index !== null) void playTrackRef.current(index)
  }, [automaticRandomPlayback, listState, playerSettingsLoaded, tracks])

  useEffect(() => clearAutoplayGestureFallback, [clearAutoplayGestureFallback])

  useEffect(() => {
    if (!notificationVisible) return

    const timer = window.setTimeout(() => {
      setNotificationVisible(false)
      setExpanded(false)
      const state = sharedStateRef.current
      if (state.ownerTabId && state.ownerTabId !== tabIdRef.current) {
        sendPlayerMessage({
          type: 'command',
          from: tabIdRef.current,
          command: { action: 'expanded', value: false },
        })
      } else {
        publishSharedStateRef.current({
          expanded: false,
          notification: '',
          notificationUntil: 0,
        })
      }
    }, Math.max(0, sharedStateRef.current.notificationUntil - Date.now()))

    return () => window.clearTimeout(timer)
  }, [notificationKey, notificationVisible, sendPlayerMessage])

  const playTrack = useCallback(async (index: number) => {
    const track = tracksRef.current[index]
    const audio = audioRef.current
    if (!track || !audio) return

    const generation = generationRef.current + 1
    generationRef.current = generation
    handledFailureRef.current = null
    const sharedState = sharedStateRef.current
    const resumeAt = sharedState.trackUrl === track.publicUrl && !sharedState.playing
      ? sharedState.currentTime
      : 0
    currentIndexRef.current = index
    setSelectedTrack(track)
    setPlaybackMessage('')
    setNotificationVisible(false)
    setPlaying(false)

    if (!audio.paused) {
      suppressPauseBroadcastRef.current = true
      audio.pause()
    }
    const tabId = tabIdRef.current
    publishSharedStateRef.current({
      ownerTabId: tabId || null,
      trackUrl: track.publicUrl,
      currentTime: 0,
      playing: false,
      notification: '',
      notificationUntil: 0,
    })
    audio.src = track.publicUrl
    audio.load()
    audio.volume = volume
    if (resumeAt > 0) {
      audio.addEventListener('loadedmetadata', () => {
        if (generation !== generationRef.current || !Number.isFinite(audio.duration)) return
        audio.currentTime = Math.min(resumeAt, audio.duration)
      }, { once: true })
    }

    try {
      await audio.play()
      if (generation !== generationRef.current) return

      clearAutoplayGestureFallback()
      setPlaying(true)
      const notice = `Now playing: ${track.filename}`
      const notificationUntil =
        Date.now() + customization.notificationDurationSeconds * 1000
      setExpanded(customization.notificationEnabled)
      setNotification(customization.notificationEnabled ? notice : '')
      setNotificationKey((key) => key + 1)
      setNotificationVisible(customization.notificationEnabled)
      publishSharedStateRef.current({
        ownerTabId: tabId || null,
        trackUrl: track.publicUrl,
        currentTime: audio.currentTime,
        playing: true,
        expanded: customization.notificationEnabled,
        notification: customization.notificationEnabled ? notice : '',
        notificationUntil: customization.notificationEnabled ? notificationUntil : 0,
      })
    } catch (error) {
      if (generation !== generationRef.current || errorName(error) === 'AbortError') return

      if (errorName(error) === 'NotAllowedError') {
        setPlaying(false)
        setPlaybackMessage('Your browser blocked autoplay. Interact with the page to start music.')
        registerAutoplayGestureFallback(index)
        publishSharedStateRef.current({
          ownerTabId: null,
          playing: false,
          currentTime: audio.currentTime,
        })
        return
      }

      failTrackRef.current(index, generation)
    }
  }, [clearAutoplayGestureFallback, customization, registerAutoplayGestureFallback, volume])

  playTrackRef.current = playTrack

  const failTrack = useCallback((index: number, generation: number) => {
    if (generation !== generationRef.current || handledFailureRef.current === generation) return
    handledFailureRef.current = generation
    failedIndexesRef.current.add(index)
    setPlaying(false)

    const nextIndex = chooseRandomIndex(
      tracksRef.current.length,
      index,
      failedIndexesRef.current
    )

    if (nextIndex === null) {
      setPlaybackMessage('This audio file could not be played. No other playable tracks were found.')
      return
    }

    setPlaybackMessage('This audio file could not be played. Trying another track…')
    void playTrackRef.current(nextIndex)
  }, [])

  failTrackRef.current = failTrack

  const handleRemoteCommand = useCallback((command: PlayerCommand) => {
    const audio = audioRef.current
    if (command.action === 'pause') {
      if (audio && !audio.paused) {
        audio.pause()
      } else {
        publishSharedStateRef.current({
          playing: false,
          ownerTabId: null,
          currentTime: audio?.currentTime ?? sharedStateRef.current.currentTime,
        })
      }
      return
    }

    if (command.action === 'volume') {
      setVolume(command.value)
      if (audio) audio.volume = command.value
      publishSharedStateRef.current({ volume: command.value })
      return
    }

    if (command.action === 'expanded') {
      setExpanded(command.value)
      if (!command.value) setNotificationVisible(false)
      publishSharedStateRef.current({
        expanded: command.value,
        ...(command.value ? {} : { notification: '', notificationUntil: 0 }),
      })
      return
    }

    setHidden(command.value)
    publishSharedStateRef.current({ hidden: command.value })
  }, [])

  handleRemoteCommandRef.current = handleRemoteCommand

  const handlePlayPause = useCallback(() => {
    const audio = audioRef.current
    if (!audio || listState !== 'ready' || tracksRef.current.length === 0) return
    clearAutoplayGestureFallback()

    if (playing) {
      const ownerTabId = sharedStateRef.current.ownerTabId
      if (ownerTabId && ownerTabId !== tabIdRef.current) {
        sendPlayerMessage({
          type: 'command',
          from: tabIdRef.current,
          command: { action: 'pause' },
        })
      } else if (!audio.paused) {
        audio.pause()
      } else {
        publishSharedStateRef.current({
          playing: false,
          ownerTabId: null,
          currentTime: sharedStateRef.current.currentTime,
        })
      }
      return
    }

    if (
      selectedTrack &&
      audio.getAttribute('src') === selectedTrack.publicUrl &&
      currentIndexRef.current !== null
    ) {
      if (failedIndexesRef.current.has(currentIndexRef.current)) {
        void playTrackRef.current(currentIndexRef.current)
        return
      }

      setPlaybackMessage('')
      const ownerTabId = sharedStateRef.current.ownerTabId
      if (ownerTabId && ownerTabId !== tabIdRef.current) {
        void playTrackRef.current(currentIndexRef.current)
        return
      }
      const tabId = tabIdRef.current
      publishSharedStateRef.current({
        ownerTabId: tabId || null,
        playing: true,
        trackUrl: selectedTrack.publicUrl,
      })
      audio.volume = volume
      void audio.play().catch((error: unknown) => {
        if (errorName(error) === 'NotAllowedError') {
          setPlaybackMessage('Use the play button to allow music playback in your browser.')
          publishSharedStateRef.current({ playing: false, ownerTabId: null })
        }
      })
      return
    }

    const randomIndex = audio.src && currentIndexRef.current !== null
      ? chooseRandomIndex(tracksRef.current.length, currentIndexRef.current, failedIndexesRef.current)
      : currentIndexRef.current ?? chooseRandomIndex(
        tracksRef.current.length,
        null,
        failedIndexesRef.current
      )
    if (randomIndex === null) {
      setPlaybackMessage('No playable local music files were found.')
      return
    }
    void playTrackRef.current(randomIndex)
  }, [
    clearAutoplayGestureFallback,
    listState,
    playing,
    selectedTrack,
    sendPlayerMessage,
    volume,
  ])

  const handleNext = useCallback(() => {
    clearAutoplayGestureFallback()
    const nextIndex = chooseRandomIndex(
      tracksRef.current.length,
      currentIndexRef.current,
      failedIndexesRef.current
    )
    if (nextIndex === null) {
      setPlaybackMessage('No playable local music files were found.')
      return
    }
    void playTrackRef.current(nextIndex)
  }, [clearAutoplayGestureFallback])

  const handleVolumeChange = (nextVolume: number) => {
    const ownerTabId = sharedStateRef.current.ownerTabId
    if (ownerTabId && ownerTabId !== tabIdRef.current) {
      sendPlayerMessage({
        type: 'command',
        from: tabIdRef.current,
        command: { action: 'volume', value: nextVolume },
      })
    } else {
      setVolume(nextVolume)
      if (audioRef.current) audioRef.current.volume = nextVolume
      publishSharedStateRef.current({ volume: nextVolume })
    }

    if (customization.rememberVolume) {
      try {
        window.localStorage.setItem(VOLUME_PREFERENCE_KEY, String(nextVolume))
        setPreferenceMessage('')
      } catch {
        setPreferenceMessage('Your browser blocked saving the volume preference.')
      }
    }
  }

  const handleSettingChange = (action: 'expanded' | 'hidden', value: boolean) => {
    const ownerTabId = sharedStateRef.current.ownerTabId
    if (ownerTabId && ownerTabId !== tabIdRef.current) {
      sendPlayerMessage({
        type: 'command',
        from: tabIdRef.current,
        command: { action, value },
      })
      return
    }

    if (action === 'expanded') {
      setExpanded(value)
      if (!value) setNotificationVisible(false)
    } else {
      setHidden(value)
    }
    publishSharedStateRef.current({
      [action]: value,
      ...(action === 'expanded' && !value ? { notification: '', notificationUntil: 0 } : {}),
    })
  }

  const handleEnded = () => {
    setPlaying(false)
    if (!automaticRandomPlayback) {
      publishSharedStateRef.current({
        playing: false,
        ownerTabId: null,
        currentTime: 0,
      })
      return
    }
    const nextIndex = chooseRandomIndex(
      tracksRef.current.length,
      currentIndexRef.current,
      failedIndexesRef.current
    )
    if (nextIndex === null) {
      setPlaybackMessage('No playable local music files were found.')
      return
    }
    void playTrackRef.current(nextIndex)
  }

  const handleMediaError = () => {
    const index = currentIndexRef.current
    if (index !== null) failTrackRef.current(index, generationRef.current)
  }

  const hasTracks = tracks.length > 0
  const noTracksAvailable = listState === 'ready' && !hasTracks
  const playerStyle = getPlayerAppearanceStyle(customization)
  const edgeProperty = customization.position === 'bottom-left' ? 'left' : 'right'
  const safeAreaEdge = customization.position === 'bottom-left'
    ? 'env(safe-area-inset-left)'
    : 'env(safe-area-inset-right)'

  const audioElement = (
    <audio
      ref={audioRef}
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      onEnded={handleEnded}
      onError={handleMediaError}
      onPlay={() => {
        setPlaying(true)
        if (sharedStateRef.current.ownerTabId === tabIdRef.current) {
          publishSharedStateRef.current({
            playing: true,
            trackUrl: tracksRef.current[currentIndexRef.current ?? -1]?.publicUrl ?? null,
          })
        }
      }}
      onPause={() => {
        setPlaying(false)
        if (suppressPauseBroadcastRef.current) {
          suppressPauseBroadcastRef.current = false
          return
        }
        if (sharedStateRef.current.ownerTabId === tabIdRef.current) {
          publishSharedStateRef.current({
            playing: false,
            ownerTabId: null,
            currentTime: audioRef.current?.currentTime ?? sharedStateRef.current.currentTime,
          })
        }
      }}
      onTimeUpdate={() => {
        const audio = audioRef.current
        const now = Date.now()
        if (
          audio &&
          sharedStateRef.current.ownerTabId === tabIdRef.current &&
          now - lastProgressBroadcastRef.current >= 1000
        ) {
          lastProgressBroadcastRef.current = now
          publishSharedStateRef.current({ currentTime: audio.currentTime })
        }
      }}
    />
  )

  if (hidden) {
    return (
      <>
        {audioElement}
        <button
          type="button"
          className={styles.restoreButton}
          style={{ ...playerStyle, [edgeProperty]: `max(1rem, ${safeAreaEdge})` }}
          aria-controls={playerId}
          onClick={() => handleSettingChange('hidden', false)}
        >
          Open Music Player
        </button>
      </>
    )
  }

  return (
    <>
      {audioElement}
      <aside
        id={playerId}
        className={`${styles.player} ${expanded ? styles.expanded : styles.minimized} ${styles[customization.animationStyle]}`}
        style={{
          ...playerStyle,
          [edgeProperty]: `max(1rem, ${safeAreaEdge})`,
        }}
        aria-label="Local music player"
      >
        <div className={styles.header}>
          <div className={styles.trackInfo}>
            <p className={styles.eyebrow}>{customization.displayName}</p>
            <p className={styles.filename} title={selectedTrack?.filename ?? undefined}>
              {listState === 'loading'
                ? 'Finding a song…'
                : selectedTrack?.filename ?? 'No songs yet'}
            </p>
          </div>
          <button
            type="button"
            className={styles.button}
            onClick={handlePlayPause}
            disabled={!hasTracks || listState === 'loading'}
            aria-label={playing ? 'Pause music' : 'Play music'}
            title={playing ? 'Pause music' : 'Play music'}
          >
            {playing ? 'Pause music' : 'Play music'}
          </button>
          <button
            type="button"
            className={`${styles.iconButton} ${styles.expandedOnly}`}
            onClick={handleNext}
            disabled={!hasTracks}
            aria-label="Play next random song"
            title="Play next random song"
          >
            ↻
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => handleSettingChange('expanded', !expanded)}
            aria-label={expanded ? 'Minimize player' : 'Restore player'}
            aria-expanded={expanded}
            title={expanded ? 'Minimize player' : 'Restore player'}
          >
            {expanded ? '⌄' : '⌃'}
          </button>
          <button
            type="button"
            className={`${styles.iconButton} ${styles.expandedOnly}`}
            onClick={() => handleSettingChange('hidden', true)}
            aria-label="Hide music player without stopping playback"
            title="Hide music player"
          >
            ×
          </button>
        </div>

        {notificationVisible && (
          <p className={styles.notification} role="status" aria-live="polite">
            {notification}
          </p>
        )}

        {(expanded || listState === 'error' || noTracksAvailable || playbackMessage || preferenceMessage) && (
          <div className={styles.details}>
            {listState === 'error' && (
              <p className={styles.message} role="alert">{listError}</p>
            )}
            {noTracksAvailable && (
              <p className={styles.message} role="status">
                No supported audio files were found in the music folder.
              </p>
            )}
            {playbackMessage && <p className={styles.message} role="status">{playbackMessage}</p>}
            {preferenceMessage && <p className={styles.message} role="status">{preferenceMessage}</p>}
            {(listState === 'error' || noTracksAvailable) && (
              <button
                type="button"
                className={styles.button}
                onClick={() => setReload((value) => value + 1)}
              >
                Check again
              </button>
            )}
          </div>
        )}

        <div className={styles.details}>
          {customization.collapsedShowVolume || volumeControlOpen ? (
            <label className={styles.volume} htmlFor={`${playerId}-volume`}>
              <span>Music volume</span>
              <input
                id={`${playerId}-volume`}
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={(event) => handleVolumeChange(Number(event.currentTarget.value))}
                aria-label="Music volume"
              />
            </label>
          ) : (
            <button
              type="button"
              className={styles.volumeToggle}
              onClick={() => setVolumeControlOpen(true)}
              aria-expanded={volumeControlOpen}
              aria-label="Show music volume controls"
            >
              Volume
            </button>
          )}
          {customization.collapsedShowVolume === false && volumeControlOpen && (
            <button
              type="button"
              className={styles.volumeToggle}
              onClick={() => setVolumeControlOpen(false)}
              aria-label="Hide music volume controls"
            >
              Close volume
            </button>
          )}
          {expanded && (
            <a
              className={`${styles.button} ${styles.externalLink}`}
              href={SPOTIFY_PLAYLIST_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open Spotify Playlist
            </a>
          )}
        </div>

      </aside>
    </>
  )
}
