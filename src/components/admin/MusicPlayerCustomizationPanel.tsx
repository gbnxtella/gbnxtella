'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_PLAYER_CUSTOMIZATION, parsePlayerCustomizationSettings } from '@/lib/player-customization'
import { getPlayerAppearanceStyle } from '@/lib/player-appearance'
import type { PlayerCustomizationSettings } from '@/types/settings'
import playerStyles from '@/components/shared/LocalMusicPlayer.module.css'

interface MusicPlayerSettings {
  automaticRandomPlayback: boolean
  defaultVolume: number
  customization: PlayerCustomizationSettings
}

function parseFontFamily(value: string): PlayerCustomizationSettings['fontFamily'] {
  if (value === 'sans-serif' || value === 'cursive') return value
  return 'serif'
}

function parseAnimationStyle(value: string): PlayerCustomizationSettings['animationStyle'] {
  if (value === 'fade' || value === 'scale') return value
  return 'slide'
}

const initialSettings: MusicPlayerSettings = {
  automaticRandomPlayback: true,
  defaultVolume: 50,
  customization: { ...DEFAULT_PLAYER_CUSTOMIZATION },
}

type LoadState = 'loading' | 'ready' | 'error'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parseSettings(value: unknown): MusicPlayerSettings | null {
  if (!isRecord(value)) return null
  const customization = parsePlayerCustomizationSettings(value.customization)
  if (
    typeof value.automaticRandomPlayback !== 'boolean' ||
    typeof value.defaultVolume !== 'number' ||
    !Number.isInteger(value.defaultVolume) ||
    value.defaultVolume < 0 ||
    value.defaultVolume > 100 ||
    !customization
  ) return null

  return {
    automaticRandomPlayback: value.automaticRandomPlayback,
    defaultVolume: value.defaultVolume,
    customization,
  }
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-gold-400/20 bg-plum-900/45 p-5 md:p-6">
      <div className="mb-5">
        <h3 className="font-serif text-xl text-ivory-50">{title}</h3>
        {description && <p className="mt-1 text-sm leading-6 text-lavender-300">{description}</p>}
      </div>
      {children}
    </section>
  )
}

function RangeField({
  label,
  value,
  min,
  max,
  suffix = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between gap-3 text-sm text-ivory-50">
        <span>{label}</span>
        <output className="text-xs tabular-nums text-lavender-300">{value}{suffix}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step="1"
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="h-2 w-full cursor-pointer accent-[#d6b56d]"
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
          onChange={(event) => onChange(event.currentTarget.value.toUpperCase())}
          aria-label={label}
          className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
        />
      </span>
    </label>
  )
}

function CheckField({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  label: string
  description: string
  checked: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-black/10 p-3">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.currentTarget.checked)}
        className="mt-1 h-4 w-4 shrink-0 accent-[#d6b56d] disabled:opacity-70"
      />
      <span>
        <span className="block text-sm font-medium text-ivory-50">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-lavender-300">{description}</span>
      </span>
    </label>
  )
}

export function MusicPlayerCustomizationPanel() {
  const [state, setState] = useState<LoadState>('loading')
  const [saved, setSaved] = useState<MusicPlayerSettings>(initialSettings)
  const [draft, setDraft] = useState<MusicPlayerSettings>(initialSettings)
  const [previewExpanded, setPreviewExpanded] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft)

  useEffect(() => {
    const controller = new AbortController()

    async function loadSettings() {
      try {
        const response = await fetch('/api/admin/music', {
          cache: 'no-store',
          credentials: 'same-origin',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(
            isRecord(payload) && typeof payload.error === 'string'
              ? payload.error
              : 'Music player settings could not be loaded.',
          )
        }
        const settings = parseSettings(payload)
        if (!settings) throw new Error('The saved music player settings are invalid.')
        setSaved(settings)
        setDraft(settings)
        setState('ready')
      } catch (loadError) {
        if (loadError instanceof DOMException && loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Music player settings could not be loaded.')
        setState('error')
      }
    }

    void loadSettings()
    return () => controller.abort()
  }, [])

  function updateCustomization<K extends keyof PlayerCustomizationSettings>(
    key: K,
    value: PlayerCustomizationSettings[K],
  ) {
    setDraft((current) => ({
      ...current,
      customization: { ...current.customization, [key]: value },
    }))
    setNotice('')
    setError('')
  }

  async function save(nextSettings: MusicPlayerSettings = draft) {
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/music', {
        method: 'PATCH',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextSettings),
      })
      const payload: unknown = await response.json()
      if (!response.ok) {
        throw new Error(
          isRecord(payload) && typeof payload.error === 'string'
            ? payload.error
            : 'Music player settings could not be saved.',
        )
      }
      setSaved(nextSettings)
      setDraft(nextSettings)
      setNotice('Music player settings saved.')
      window.dispatchEvent(new Event('ella-player-settings-updated'))
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Music player settings could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const customization = draft.customization

  return (
    <div className="mt-8 space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
          Player settings
        </p>
        <h2 className="mt-2 font-serif text-2xl text-ivory-50">Music player customization</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-lavender-300">
          Adjust the floating local music player. The preview is visual only and never starts or interrupts visitor playback.
        </p>
      </header>

      {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-100">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-rose-300/30 bg-plum-950 px-4 py-3 text-sm text-rose-100">{error}</p>}
      {state === 'loading' && <p role="status" className="text-sm text-lavender-300">Loading saved player settings…</p>}
      {state === 'error' && (
        <button type="button" onClick={() => window.location.reload()} className="rounded-full border border-gold-400/40 px-4 py-2 text-sm text-gold-400">
          Reload settings
        </button>
      )}

      {state === 'ready' && (
        <>
          <Section title="Live preview" description="Switch between expanded and compact views. The current song title and play/pause control stay visible in both.">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setPreviewExpanded(true)} aria-pressed={previewExpanded} className={`rounded-full border px-4 py-2 text-sm ${previewExpanded ? 'border-gold-400 bg-gold-400 text-plum-950' : 'border-gold-400/30 text-lavender-300'}`}>
                Expanded preview
              </button>
              <button type="button" onClick={() => setPreviewExpanded(false)} aria-pressed={!previewExpanded} className={`rounded-full border px-4 py-2 text-sm ${!previewExpanded ? 'border-gold-400 bg-gold-400 text-plum-950' : 'border-gold-400/30 text-lavender-300'}`}>
                Compact preview
              </button>
            </div>
            <div className="relative mt-5 min-h-40 overflow-hidden rounded-xl border border-white/10 bg-plum-950/60 p-4">
              <aside
                className={`${playerStyles.player} ${previewExpanded ? playerStyles.expanded : playerStyles.minimized} ${playerStyles[customization.animationStyle]}`}
                style={{
                  ...getPlayerAppearanceStyle(customization),
                  position: 'absolute',
                  width: 'min(var(--player-width), 100%)',
                  maxWidth: 'calc(100% - 1rem)',
                  left: customization.position === 'bottom-left' ? '1rem' : undefined,
                  right: customization.position === 'bottom-right' ? '1rem' : undefined,
                  bottom: '1rem',
                }}
                aria-label="Visual preview of the local music player"
              >
                <div className={playerStyles.header}>
                  <div className={playerStyles.trackInfo}>
                    <p className={playerStyles.eyebrow}>{customization.displayName}</p>
                    <p className={playerStyles.filename} title="Passenger Seat - Stephen Speaks.mp3">
                      Passenger Seat - Stephen Speaks.mp3
                    </p>
                  </div>
                  <button type="button" className={playerStyles.button} disabled aria-label="Preview play music control">
                    Play
                  </button>
                  <button type="button" className={playerStyles.iconButton} disabled aria-label="Preview minimize or restore control">
                    {previewExpanded ? '⌄' : '⌃'}
                  </button>
                </div>
                {customization.notificationEnabled && previewExpanded && (
                  <p className={playerStyles.notification} role="status">Now playing: Passenger Seat - Stephen Speaks.mp3</p>
                )}
                {previewExpanded && (
                  <div className={playerStyles.details}>
                    {customization.collapsedShowVolume && (
                      <label className={playerStyles.volume}>
                        <span>Music volume</span>
                        <input type="range" min="0" max="1" defaultValue={draft.defaultVolume / 100} disabled aria-label="Preview music volume" />
                      </label>
                    )}
                    <span className={`${playerStyles.button} ${playerStyles.externalLink}`} aria-hidden="true">
                      Open playlist link
                    </span>
                  </div>
                )}
              </aside>
            </div>
            <p className="mt-3 text-xs text-lavender-300">
              Sample track name only. Preview controls do not control or imitate audio playback.
            </p>
          </Section>

          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Name and layout">
              <div className="space-y-5">
                <label className="block text-sm text-ivory-50">
                  Player display name
                  <input value={customization.displayName} maxLength={60} onChange={(event) => updateCustomization('displayName', event.currentTarget.value)} className="mt-2 min-h-11 w-full rounded-xl border border-gold-400/25 bg-plum-950 px-3 text-sm text-ivory-50" />
                </label>
                <label className="block text-sm text-ivory-50">
                  Player position
                  <select value={customization.position} onChange={(event) => updateCustomization('position', event.currentTarget.value === 'bottom-left' ? 'bottom-left' : 'bottom-right')} className="mt-2 min-h-11 w-full rounded-xl border border-gold-400/25 bg-plum-950 px-3 text-sm text-ivory-50">
                    <option value="bottom-left">Bottom left</option>
                    <option value="bottom-right">Bottom right</option>
                  </select>
                </label>
                <RangeField label="Expanded player width" value={customization.playerWidth} min={240} max={420} suffix=" px" onChange={(value) => updateCustomization('playerWidth', value)} />
                <RangeField label="Compact player width" value={customization.collapsedSize} min={150} max={300} suffix=" px" onChange={(value) => updateCustomization('collapsedSize', value)} />
                <RangeField label="Border radius" value={customization.borderRadius} min={8} max={36} suffix=" px" onChange={(value) => updateCustomization('borderRadius', value)} />
                <label className="block text-sm text-ivory-50">
                  Typography
                  <select value={customization.fontFamily} onChange={(event) => updateCustomization('fontFamily', parseFontFamily(event.currentTarget.value))} className="mt-2 min-h-11 w-full rounded-xl border border-gold-400/25 bg-plum-950 px-3 text-sm text-ivory-50">
                    <option value="serif">Elegant serif</option>
                    <option value="sans-serif">Clean sans serif</option>
                    <option value="cursive">Handwritten-style cursive</option>
                  </select>
                </label>
              </div>
            </Section>

            <Section title="Color and finish">
              <div className="space-y-4">
                <ColorField label="Background color" value={customization.backgroundColor} onChange={(value) => updateCustomization('backgroundColor', value)} />
                <RangeField label="Background opacity" value={customization.opacity} min={50} max={100} suffix="%" onChange={(value) => updateCustomization('opacity', value)} />
                <ColorField label="Text color" value={customization.textColor} onChange={(value) => updateCustomization('textColor', value)} />
                <ColorField label="Accent and control color" value={customization.accentColor} onChange={(value) => updateCustomization('accentColor', value)} />
                <ColorField label="Notification background" value={customization.notificationBackgroundColor} onChange={(value) => updateCustomization('notificationBackgroundColor', value)} />
                <ColorField label="Notification text" value={customization.notificationTextColor} onChange={(value) => updateCustomization('notificationTextColor', value)} />
                <RangeField label="Shadow strength" value={customization.shadowIntensity} min={0} max={100} suffix="%" onChange={(value) => updateCustomization('shadowIntensity', value)} />
              </div>
            </Section>

            <Section title="Playback and controls">
              <div className="space-y-4">
                <RangeField label="Default volume" value={draft.defaultVolume} min={0} max={100} suffix="%" onChange={(value) => setDraft((current) => ({ ...current, defaultVolume: value }))} />
                <CheckField label="Automatic random playback" description="Start after the visitor's first interaction, then choose another random local song when a track ends." checked={draft.automaticRandomPlayback} onChange={(checked) => setDraft((current) => ({ ...current, automaticRandomPlayback: checked }))} />
                <CheckField label="Show compact volume control" description="When turned off, a volume button opens the slider so volume remains accessible." checked={customization.collapsedShowVolume} onChange={(checked) => updateCustomization('collapsedShowVolume', checked)} />
                <CheckField label="Keep current song title visible" description="Required so visitors can identify the song in both layouts." checked disabled />
                <CheckField label="Keep play/pause control visible" description="Required so visitors can control playback in both layouts." checked disabled />
              </div>
            </Section>

            <Section title="Notification and motion">
              <div className="space-y-4">
                <CheckField label="Show new-song notification" description="Briefly expands the player and announces the song when playback starts or changes." checked={customization.notificationEnabled} onChange={(checked) => updateCustomization('notificationEnabled', checked)} />
                <RangeField label="Notification duration" value={customization.notificationDurationSeconds} min={1} max={10} suffix=" sec" onChange={(value) => updateCustomization('notificationDurationSeconds', value)} />
                <label className="block text-sm text-ivory-50">
                  Transition style
                  <select value={customization.animationStyle} onChange={(event) => updateCustomization('animationStyle', parseAnimationStyle(event.currentTarget.value))} className="mt-2 min-h-11 w-full rounded-xl border border-gold-400/25 bg-plum-950 px-3 text-sm text-ivory-50">
                    <option value="fade">Soft fade</option>
                    <option value="slide">Gentle slide</option>
                    <option value="scale">Subtle scale</option>
                  </select>
                </label>
                <RangeField label="Transition speed" value={customization.animationSpeed} min={100} max={500} suffix=" ms" onChange={(value) => updateCustomization('animationSpeed', value)} />
              </div>
            </Section>
          </div>

          <footer className="flex flex-wrap justify-end gap-3">
            <button type="button" disabled={!dirty || saving} onClick={() => { setDraft(saved); setError(''); setNotice('Unsaved changes were cancelled.') }} className="rounded-full border border-gold-400/35 px-5 py-2.5 text-sm text-lavender-300 disabled:cursor-not-allowed disabled:opacity-50">
              Cancel
            </button>
            <button type="button" disabled={saving} onClick={() => void save(initialSettings)} className="rounded-full border border-gold-400/35 px-5 py-2.5 text-sm text-gold-400 disabled:cursor-wait disabled:opacity-50">
              Reset to default
            </button>
            <button type="button" disabled={!dirty || saving} onClick={() => void save()} className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-950 disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </footer>
        </>
      )}
    </div>
  )
}
