'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Music2, Pause, Play, SkipForward, Volume2 } from 'lucide-react'
import {
  DEFAULT_PLAYER_CUSTOMIZATION,
  isPlayerCustomizationSettings,
  parsePlayerCustomizationSettings,
} from '@/lib/player-customization'
import playerMotion from '@/components/shared/MusicPlayerMotion.module.css'
import type {
  PlayerAnimationStyle,
  PlayerCustomizationSettings,
  PlayerPosition,
  PlayerTheme,
} from '@/types/settings'

type LoadState = 'loading' | 'ready' | 'error'
type PreviewVisibility = 'expanded' | 'collapsed' | 'hidden'
type PreviewMotion = 'appearance' | 'entrance' | 'exit' | 'collapsed'

const previewTracks = [
  { title: 'A song for you', artist: 'Sample artist', art: 'from-rose-300 via-purple-500 to-emerald-500' },
  { title: 'A quiet moment', artist: 'Sample artist', art: 'from-amber-200 via-pink-400 to-violet-500' },
  { title: 'Still thinking of you', artist: 'Sample artist', art: 'from-emerald-300 via-teal-500 to-indigo-500' },
]

const animationClasses: Record<PlayerAnimationStyle, string> = {
  fade: playerMotion.fade,
  slide: playerMotion.slide,
  scale: playerMotion.scale,
}

const themeColors: Record<Exclude<PlayerTheme, 'custom'>, Pick<
  PlayerCustomizationSettings,
  'backgroundColor' | 'textColor' | 'accentColor'
>> = {
  dark: { backgroundColor: '#171717', textColor: '#F5F5F5', accentColor: '#A3A3A3' },
  light: { backgroundColor: '#FFF7ED', textColor: '#24152F', accentColor: '#7C3AED' },
  purple: { backgroundColor: '#24152F', textColor: '#FFF7ED', accentColor: '#56A981' },
  emerald: { backgroundColor: '#12352C', textColor: '#F0FDF4', accentColor: '#A7F3D0' },
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const value: unknown = await response.json()
  if (!isRecord(value)) throw new Error('The server returned an invalid response.')
  return value
}

function withAlpha(hex: string, opacity: number): string {
  const alpha = Math.min(1, Math.max(0, opacity / 100))
  const red = Number.parseInt(hex.slice(1, 3), 16)
  const green = Number.parseInt(hex.slice(3, 5), 16)
  const blue = Number.parseInt(hex.slice(5, 7), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-gold-400/20 bg-plum-900/45 p-5 md:p-6">
      <div className="mb-5">
        <h3 className="font-serif text-xl text-ivory-50">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-lavender-300">{description}</p>
      </div>
      {children}
    </section>
  )
}

function ToggleField({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/10 p-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-[#56A981]"
      />
      <span>
        <span className="block text-sm font-medium text-ivory-50">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-lavender-300">{description}</span>
      </span>
    </label>
  )
}

function RangeField({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  unit: string
  onChange: (value: number) => void
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between gap-3 text-sm text-ivory-50">
        <span>{label}</span>
        <output className="text-xs tabular-nums text-lavender-300">{value}{unit}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step="1"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-2 w-full cursor-pointer accent-[#56A981]"
      />
    </label>
  )
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/10 px-3 py-2">
      <span className="text-sm text-ivory-50">{label}</span>
      <span className="flex items-center gap-2">
        <span className="text-xs uppercase text-lavender-300">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          aria-label={label}
          className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
        />
      </span>
    </label>
  )
}

function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-ivory-50">{label}</span>
      <select
        value={value}
        onChange={(event) => {
          const option = options.find((item) => item.value === event.target.value)
          if (option) onChange(option.value)
        }}
        className="min-h-11 w-full rounded-xl border border-gold-400/25 bg-plum-900 px-3 text-sm text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  )
}

export function PlayerCustomizationPanel() {
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [savedSettings, setSavedSettings] = useState<PlayerCustomizationSettings>({
    ...DEFAULT_PLAYER_CUSTOMIZATION,
  })
  const [draft, setDraft] = useState<PlayerCustomizationSettings>({
    ...DEFAULT_PLAYER_CUSTOMIZATION,
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [previewVisibility, setPreviewVisibility] = useState<PreviewVisibility>('expanded')
  const [previewPlaying, setPreviewPlaying] = useState(false)
  const [previewVolume, setPreviewVolume] = useState(50)
  const [previewTrackIndex, setPreviewTrackIndex] = useState(0)
  const [previewMotion, setPreviewMotion] = useState<PreviewMotion>('entrance')
  const previewTimerRef = useRef<number | null>(null)

  const isDirty = JSON.stringify(draft) !== JSON.stringify(savedSettings)

  async function loadSettings() {
    setLoadState('loading')
    setErrorMessage('')
    try {
      const response = await fetch('/api/admin/music-settings', { cache: 'no-store' })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Player settings could not be loaded.')
      }
      const settings = parsePlayerCustomizationSettings(payload.player_customization)
      if (!settings) throw new Error('Player customization settings are invalid.')
      setSavedSettings(settings)
      setDraft(settings)
      setLoadState('ready')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Player settings could not be loaded.')
      setLoadState('error')
    }
  }

  useEffect(() => {
    void loadSettings()
  }, [])

  useEffect(() => () => {
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current)
  }, [])

  useEffect(() => {
    if (!isDirty) return
    const warnBeforeLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeLeave)
    return () => window.removeEventListener('beforeunload', warnBeforeLeave)
  }, [isDirty])

  function update<K extends keyof PlayerCustomizationSettings>(
    key: K,
    value: PlayerCustomizationSettings[K]
  ) {
    setDraft((current) => ({ ...current, [key]: value }))
    setNotice('')
  }

  function movePreview(nextVisibility: PreviewVisibility, motion: PreviewMotion) {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current)
      previewTimerRef.current = null
    }
    setPreviewMotion(motion)
    setPreviewVisibility(nextVisibility)
  }

  function previewNextTrack() {
    setPreviewTrackIndex((index) => (index + 1) % previewTracks.length)
    movePreview('expanded', 'entrance')
    if (!draft.notificationEnabled || !draft.autoCollapseAfterNewTrack) return

    previewTimerRef.current = window.setTimeout(() => {
      previewTimerRef.current = null
      setPreviewMotion('exit')
      setPreviewVisibility('collapsed')
    }, draft.notificationDurationSeconds * 1000)
  }

  function setTheme(theme: PlayerTheme) {
    const colors = theme === 'custom' ? {} : themeColors[theme]
    setDraft((current) => ({ ...current, theme, ...colors }))
    setNotice('')
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isPlayerCustomizationSettings(draft)) {
      setErrorMessage('Keep at least one collapsed playback control visible and check the customization values.')
      return
    }
    setSaving(true)
    setErrorMessage('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/music-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerCustomization: draft }),
      })
      const payload = await readJson(response)
      if (!response.ok) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Player settings could not be saved.')
      }
      setSavedSettings({ ...draft })
      setNotice('Player customization saved.')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Player settings could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  function cancelChanges() {
    if (isDirty && !window.confirm('Discard your unsaved player customization changes?')) return
    setDraft({ ...savedSettings })
    setErrorMessage('')
    setNotice('')
  }

  function resetToDefaults() {
    setDraft({ ...DEFAULT_PLAYER_CUSTOMIZATION })
    setNotice('')
    setErrorMessage('')
  }

  function positionClass(position: PlayerPosition): string {
    return position === 'bottom-left' ? 'self-start' : 'self-end'
  }

  const previewAnimationStyle = previewMotion === 'appearance'
    ? draft.animationStyle
    : previewMotion === 'entrance'
      ? draft.notificationEntranceAnimation
      : previewMotion === 'exit'
        ? draft.notificationExitAnimation
        : draft.collapsedAnimation

  const previewStyle = {
    backgroundColor: withAlpha(draft.backgroundColor, draft.opacity),
    color: draft.textColor,
    borderRadius: `${draft.borderRadius}px`,
    width: `min(100%, ${draft.playerWidth}px)`,
    boxShadow: `0 18px 56px rgba(13, 7, 18, ${draft.shadowIntensity / 100})`,
    transitionDuration: `${draft.animationSpeed}ms`,
    animationDuration: `${draft.animationSpeed}ms`,
  }

  return (
    <section aria-labelledby="player-customization-heading" className="mt-12 border-t border-gold-400/20 pt-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Homepage player</p>
          <h2 id="player-customization-heading" className="mt-2 font-serif text-3xl text-ivory-50">
            Player customization
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-lavender-300">
            Shape the public player and its notification. These changes do not start or interrupt Spotify playback.
          </p>
        </div>
        {isDirty && (
          <span role="status" className="rounded-full border border-amber-300/30 bg-amber-950/30 px-3 py-1.5 text-xs text-amber-100">
            Unsaved changes
          </span>
        )}
      </header>

      {errorMessage && <p role="alert" className="mb-5 rounded-xl border border-pink-200/30 bg-plum-900 px-4 py-3 text-sm text-pink-100">{errorMessage}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-300/25 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-100">{notice}</p>}
      {loadState === 'loading' && <p role="status" className="py-8 text-sm text-lavender-300">Loading player settings…</p>}
      {loadState === 'error' && (
        <button type="button" onClick={() => void loadSettings()} className="min-h-11 rounded-full border border-gold-400/40 px-4 text-sm text-ivory-50">
          Try again
        </button>
      )}

      {loadState === 'ready' && (
        <form onSubmit={saveSettings} className="space-y-5">
          <Section
            title="Playback behavior"
            description="Keep the owner’s playback controls secure while making the public player predictable."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <ToggleField
                label="Avoid recently played tracks"
                description="Skip the current song and recent selections when choosing another random track."
                checked={draft.avoidRepeatingTracks}
                onChange={(value) => update('avoidRepeatingTracks', value)}
              />
              <ToggleField
                label="Remember visitor volume"
                description="Keep the volume preference in this browser when storage is available."
                checked={draft.rememberVolume}
                onChange={(value) => update('rememberVolume', value)}
              />
              <ToggleField
                label="Continue during internal navigation"
                description="The player stays mounted across site routes; turn this off to pause when the route changes."
                checked={draft.continueOnNavigation}
                onChange={(value) => update('continueOnNavigation', value)}
              />
              <ToggleField
                label="Collapse after a new track"
                description="Show the new song first, then collapse it after the notification duration."
                checked={draft.autoCollapseAfterNewTrack}
                onChange={(value) => update('autoCollapseAfterNewTrack', value)}
              />
              <ToggleField
                label="Allow visitors to hide the player"
                description="Keep a restore control available when the player is hidden."
                checked={draft.visitorCanHide}
                onChange={(value) => update('visitorCanHide', value)}
              />
              <ToggleField
                label="Show Next Random Song"
                description="Show a skip control in the expanded player. It selects a new track; it never creates another playback stream."
                checked={draft.showNextRandom}
                onChange={(value) => update('showNextRandom', value)}
              />
              <SelectField
                label="Playback start"
                value={draft.playbackStartState}
                options={[
                  { value: 'manual', label: 'Wait for the visitor to press Play' },
                  { value: 'first-interaction', label: 'Attempt after the visitor’s first interaction' },
                ]}
                onChange={(value) => update('playbackStartState', value)}
              />
            </div>
            <p className="mt-4 rounded-xl border border-gold-400/15 bg-black/10 p-3 text-xs leading-5 text-lavender-300">
              Spotify still requires a supported Premium playback session. A first-interaction attempt respects browser autoplay rules and never bypasses them.
            </p>
          </Section>

          <Section
            title="Player appearance"
            description="Choose the floating player’s position, palette, proportions, and entrance."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <SelectField
                label="Player position"
                value={draft.position}
                options={[
                  { value: 'bottom-right', label: 'Bottom-right' },
                  { value: 'bottom-left', label: 'Bottom-left' },
                ]}
                onChange={(value) => update('position', value)}
              />
              <SelectField
                label="Theme"
                value={draft.theme}
                options={[
                  { value: 'purple', label: 'Romantic purple + emerald' },
                  { value: 'emerald', label: 'Emerald' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'light', label: 'Light' },
                  { value: 'custom', label: 'Custom colors' },
                ]}
                onChange={setTheme}
              />
              <ColorField label="Background color" value={draft.backgroundColor} onChange={(value) => update('backgroundColor', value)} />
              <ColorField label="Text color" value={draft.textColor} onChange={(value) => update('textColor', value)} />
              <ColorField label="Accent color" value={draft.accentColor} onChange={(value) => update('accentColor', value)} />
              <RangeField label="Corner radius" value={draft.borderRadius} min={8} max={36} unit="px" onChange={(value) => update('borderRadius', value)} />
              <RangeField label="Player width" value={draft.playerWidth} min={240} max={420} unit="px" onChange={(value) => update('playerWidth', value)} />
              <RangeField label="Album artwork size" value={draft.artworkSize} min={32} max={72} unit="px" onChange={(value) => update('artworkSize', value)} />
              <RangeField label="Player opacity" value={draft.opacity} min={50} max={100} unit="%" onChange={(value) => update('opacity', value)} />
              <RangeField label="Shadow intensity" value={draft.shadowIntensity} min={0} max={100} unit="%" onChange={(value) => update('shadowIntensity', value)} />
              <SelectField
                label="Animation style"
                value={draft.animationStyle}
                options={[
                  { value: 'fade', label: 'Fade' },
                  { value: 'slide', label: 'Slide' },
                  { value: 'scale', label: 'Scale' },
                ]}
                onChange={(value) => {
                  update('animationStyle', value)
                  setPreviewMotion('appearance')
                }}
              />
              <RangeField label="Animation speed" value={draft.animationSpeed} min={100} max={500} unit="ms" onChange={(value) => update('animationSpeed', value)} />
            </div>
          </Section>

          <Section
            title="Song notification"
            description="Choose what appears when Spotify confirms a new song. The default notification collapses after three seconds."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <ToggleField label="Show song notification" description="Expand the player when Spotify confirms a new track." checked={draft.notificationEnabled} onChange={(value) => update('notificationEnabled', value)} />
              <RangeField label="Display duration" value={draft.notificationDurationSeconds} min={1} max={10} unit="s" onChange={(value) => update('notificationDurationSeconds', value)} />
              <ToggleField label="Show album artwork" description="Display the current album artwork while expanded." checked={draft.notificationShowArtwork} onChange={(value) => update('notificationShowArtwork', value)} />
              <ToggleField label="Show song title" description="Display the current track title while expanded." checked={draft.notificationShowTitle} onChange={(value) => update('notificationShowTitle', value)} />
              <ToggleField label="Show artist name" description="Display the track artist while expanded." checked={draft.notificationShowArtist} onChange={(value) => update('notificationShowArtist', value)} />
              <SelectField
                label="Notification position"
                value={draft.notificationPosition}
                options={[
                  { value: 'bottom-right', label: 'Bottom-right' },
                  { value: 'bottom-left', label: 'Bottom-left' },
                ]}
                onChange={(value) => update('notificationPosition', value)}
              />
              <ColorField label="Notification background" value={draft.notificationBackgroundColor} onChange={(value) => update('notificationBackgroundColor', value)} />
              <ColorField label="Notification text" value={draft.notificationTextColor} onChange={(value) => update('notificationTextColor', value)} />
              <SelectField
                label="Entrance animation"
                value={draft.notificationEntranceAnimation}
                options={[
                  { value: 'fade', label: 'Fade' },
                  { value: 'slide', label: 'Slide' },
                  { value: 'scale', label: 'Scale' },
                ]}
                onChange={(value) => {
                  update('notificationEntranceAnimation', value)
                  setPreviewMotion('entrance')
                }}
              />
              <SelectField
                label="Exit / collapse animation"
                value={draft.notificationExitAnimation}
                options={[
                  { value: 'fade', label: 'Fade' },
                  { value: 'slide', label: 'Slide' },
                  { value: 'scale', label: 'Scale' },
                ]}
                onChange={(value) => {
                  update('notificationExitAnimation', value)
                  setPreviewMotion('exit')
                }}
              />
            </div>
          </Section>

          <Section
            title="Collapsed player"
            description="Keep the collapsed player compact. It contains only playback controls, volume, and an accessible restore affordance."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <RangeField label="Collapsed width" value={draft.collapsedSize} min={150} max={300} unit="px" onChange={(value) => update('collapsedSize', value)} />
              <RangeField label="Icon size" value={draft.collapsedIconSize} min={14} max={32} unit="px" onChange={(value) => update('collapsedIconSize', value)} />
              <ColorField label="Collapsed background" value={draft.collapsedBackgroundColor} onChange={(value) => update('collapsedBackgroundColor', value)} />
              <ColorField label="Collapsed accent" value={draft.collapsedAccentColor} onChange={(value) => update('collapsedAccentColor', value)} />
              <ToggleField label="Show volume slider" description="Control real Spotify playback volume from the collapsed player." checked={draft.collapsedShowVolume} onChange={(value) => update('collapsedShowVolume', value)} />
              <ToggleField label="Show play/pause button" description="Control real Spotify playback from the collapsed player." checked={draft.collapsedShowPlayPause} onChange={(value) => update('collapsedShowPlayPause', value)} />
              <SelectField
                label="Collapse / hide animation"
                value={draft.collapsedAnimation}
                options={[
                  { value: 'fade', label: 'Fade' },
                  { value: 'slide', label: 'Slide' },
                  { value: 'scale', label: 'Scale' },
                ]}
                onChange={(value) => {
                  update('collapsedAnimation', value)
                  setPreviewMotion('collapsed')
                }}
              />
            </div>
            {!draft.collapsedShowVolume && !draft.collapsedShowPlayPause && (
              <p role="alert" className="mt-4 text-sm text-pink-100">Keep at least one playback control visible while collapsed.</p>
            )}
          </Section>

          <Section
            title="Live preview"
            description="Test the visual states and controls without starting or interrupting Spotify playback."
          >
            <div className={`flex min-h-48 items-end rounded-2xl border border-white/10 bg-gradient-to-br from-[#322144] via-[#172b27] to-[#191522] p-4 md:p-6 ${positionClass(previewVisibility === 'expanded' ? draft.notificationPosition : draft.position)}`}>
              {previewVisibility === 'hidden' ? (
                <button
                  type="button"
                  onClick={() => movePreview('collapsed', 'collapsed')}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm ${playerMotion.notification} ${animationClasses[previewAnimationStyle]}`}
                  style={{ ...previewStyle, width: 'auto', borderColor: draft.collapsedAccentColor }}
                >
                  <Music2 size={draft.collapsedIconSize} aria-hidden="true" />
                  Restore player
                </button>
              ) : previewVisibility === 'collapsed' ? (
                <div
                  key={`${previewVisibility}:${previewTrackIndex}:${previewAnimationStyle}`}
                  className={`flex min-h-14 max-w-full items-center gap-2 border p-2 ${playerMotion.notification} ${animationClasses[previewAnimationStyle]}`}
                  style={{
                    ...previewStyle,
                    width: `min(100%, ${draft.collapsedSize}px)`,
                    backgroundColor: withAlpha(draft.collapsedBackgroundColor, draft.opacity),
                    borderColor: `${draft.collapsedAccentColor}66`,
                    borderRadius: `${draft.borderRadius}px`,
                  }}
                >
                  {draft.collapsedShowVolume && (
                    <>
                      <label className="min-w-0 flex-1">
                        <span className="sr-only">Preview volume</span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={previewVolume}
                          onChange={(event) => setPreviewVolume(Number(event.target.value))}
                          className="w-full"
                          style={{ accentColor: draft.collapsedAccentColor }}
                        />
                      </label>
                      <output className="w-9 text-right text-xs tabular-nums">{previewVolume}%</output>
                    </>
                  )}
                  {draft.collapsedShowPlayPause && (
                    <button
                      type="button"
                      onClick={() => setPreviewPlaying((playing) => !playing)}
                      aria-label={previewPlaying ? 'Preview pause' : 'Preview play'}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full"
                      style={{ backgroundColor: draft.collapsedAccentColor, color: draft.textColor }}
                    >
                      {previewPlaying ? <Pause size={draft.collapsedIconSize} /> : <Play size={draft.collapsedIconSize} fill="currentColor" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => movePreview('expanded', 'appearance')}
                    aria-label="Restore expanded preview"
                    className="grid h-11 w-8 shrink-0 place-items-center rounded-full"
                  >
                    <ChevronUp size={draft.collapsedIconSize} />
                  </button>
                </div>
              ) : (
                <div
                  key={`${previewVisibility}:${previewTrackIndex}:${previewAnimationStyle}`}
                  className={`overflow-hidden border ${playerMotion.notification} ${animationClasses[previewAnimationStyle]}`}
                  style={{
                    ...previewStyle,
                    backgroundColor: withAlpha(draft.notificationBackgroundColor, draft.opacity),
                    color: draft.notificationTextColor,
                    borderColor: `${draft.accentColor}66`,
                  }}
                >
                  <div className="flex items-center gap-3 p-3">
                    {draft.notificationShowArtwork && (
                      <div
                        role="img"
                        aria-label="Sample album artwork"
                        className={`grid shrink-0 place-items-center overflow-hidden bg-gradient-to-br ${previewTracks[previewTrackIndex].art}`}
                        style={{ width: draft.artworkSize, height: draft.artworkSize, borderRadius: Math.max(8, draft.borderRadius / 2) }}
                      >
                        <Music2 aria-hidden="true" className="text-white/90" size={draft.artworkSize / 3} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      {draft.notificationShowTitle && <p className="truncate font-serif text-sm">{previewTracks[previewTrackIndex].title}</p>}
                      {draft.notificationShowArtist && <p className="mt-1 truncate text-xs opacity-75">{previewTracks[previewTrackIndex].artist} · visual preview</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPreviewPlaying((playing) => !playing)}
                      aria-label={previewPlaying ? 'Preview pause' : 'Preview play'}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full"
                      style={{ backgroundColor: draft.accentColor, color: draft.textColor }}
                    >
                      {previewPlaying ? <Pause size={draft.collapsedIconSize} /> : <Play size={draft.collapsedIconSize} fill="currentColor" />}
                    </button>
                  </div>
                  <div className="flex items-center gap-3 border-t border-white/10 px-3 py-2">
                    <Volume2 aria-hidden="true" size={16} />
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">Preview volume</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={previewVolume}
                        onChange={(event) => setPreviewVolume(Number(event.target.value))}
                        className="w-full"
                        style={{ accentColor: draft.accentColor }}
                      />
                    </label>
                    <output className="w-9 text-right text-xs tabular-nums">{previewVolume}%</output>
                    {draft.showNextRandom && (
                      <button
                        type="button"
                        onClick={previewNextTrack}
                        aria-label="Preview next random song"
                        className="grid h-11 w-11 place-items-center rounded-full"
                      >
                        <SkipForward size={draft.collapsedIconSize} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => movePreview('collapsed', 'exit')}
                      aria-label="Minimize preview"
                      className="grid h-11 w-8 place-items-center rounded-full"
                    >
                      <ChevronDown size={draft.collapsedIconSize} />
                    </button>
                    {draft.visitorCanHide && (
                      <button
                        type="button"
                        onClick={() => movePreview('hidden', 'collapsed')}
                        aria-label="Hide preview"
                        className="min-h-11 rounded-full px-2 text-xs"
                      >
                        Hide
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
            <p className="mt-3 text-xs leading-5 text-lavender-300">
              Visual preview only; the sample controls do not connect to Spotify or simulate audio.
            </p>
          </Section>

          <div className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/20 bg-plum-950/95 p-3 shadow-xl backdrop-blur">
            <button type="button" onClick={resetToDefaults} className="min-h-11 rounded-full border border-gold-400/30 px-4 text-sm text-lavender-200">
              Reset to defaults
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={cancelChanges} disabled={!isDirty || saving} className="min-h-11 rounded-full border border-gold-400/30 px-4 text-sm text-lavender-200 disabled:opacity-40">
                Cancel
              </button>
              <button type="submit" disabled={!isDirty || saving || (!draft.collapsedShowVolume && !draft.collapsedShowPlayPause)} className="min-h-11 rounded-full bg-gold-400 px-5 text-sm font-semibold text-plum-950 disabled:cursor-not-allowed disabled:opacity-50">
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </form>
      )}
    </section>
  )
}
