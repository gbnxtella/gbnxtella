'use client'

import { useEffect, useState } from 'react'
import { AdminSectionsNav } from '@/components/admin/AdminSectionsNav'
import { MusicPlayerCustomizationPanel } from '@/components/admin/MusicPlayerCustomizationPanel'

interface LocalTrack {
  filename: string
  publicUrl: string
  type: string
}

export default function LocalMusicAdminPage() {
  const [tracks, setTracks] = useState<LocalTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadTracks() {
      setLoading(true)
      setError('')
      try {
        const response = await fetch('/api/music/local-tracks', {
          cache: 'no-store',
          signal: controller.signal,
        })
        const payload: unknown = await response.json()
        if (!response.ok) {
          throw new Error(
            typeof payload === 'object' &&
              payload !== null &&
              'error' in payload &&
              typeof payload.error === 'string'
              ? payload.error
              : 'Local music could not be loaded.',
          )
        }

        if (
          typeof payload !== 'object' ||
          payload === null ||
          !('tracks' in payload) ||
          !Array.isArray(payload.tracks)
        ) {
          throw new Error('The local music list is invalid.')
        }

        setTracks(payload.tracks.filter((track): track is LocalTrack =>
          typeof track === 'object' &&
          track !== null &&
          'filename' in track &&
          typeof track.filename === 'string' &&
          'publicUrl' in track &&
          typeof track.publicUrl === 'string' &&
          'type' in track &&
          typeof track.type === 'string',
        ))
      } catch (loadError) {
        if (loadError instanceof DOMException && loadError.name === 'AbortError') return
        setError(loadError instanceof Error ? loadError.message : 'Local music could not be loaded.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadTracks()
    return () => controller.abort()
  }, [])

  return (
    <main className="garden-page min-h-screen px-5 pb-16 pt-12 text-ivory-50 md:px-8">
      <div className="mx-auto max-w-5xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
          Music library
        </p>
        <h1 className="mt-3 font-serif text-4xl">Local music</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-lavender-300">
          Songs in <code>public/music</code> are discovered automatically. Add or remove audio files
          in that folder; playback updates without changing the player code.
        </p>
        <AdminSectionsNav />
        <MusicPlayerCustomizationPanel />

        <section className="mt-8 rounded-2xl border border-gold-400/20 bg-plum-900/55 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl">Available tracks</h2>
              <p className="mt-1 text-sm text-lavender-300">
                MP3, WAV, OGG, AAC, FLAC, M4A, Opus, and WebM are supported when the browser supports the format.
              </p>
            </div>
            <span className="rounded-full border border-gold-400/30 px-3 py-1 text-xs text-gold-400">
              {loading ? 'Loading…' : `${tracks.length} track${tracks.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {error && (
            <p role="alert" className="mt-5 rounded-xl border border-pink-200/30 bg-plum-950 px-4 py-3 text-sm text-pink-100">
              {error}
            </p>
          )}

          {!loading && !error && tracks.length === 0 && (
            <p className="mt-5 rounded-xl border border-gold-400/20 px-4 py-5 text-sm text-lavender-300">
              No supported audio files are in <code>public/music</code>.
            </p>
          )}

          {tracks.length > 0 && (
            <ul className="mt-5 divide-y divide-gold-400/15 border-y border-gold-400/15">
              {tracks.map((track) => (
                <li key={track.publicUrl} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ivory-50">{track.filename}</p>
                    <p className="mt-1 text-xs text-lavender-300">{track.type}</p>
                  </div>
                  <audio controls preload="none" src={track.publicUrl} className="max-w-full">
                    Your browser does not support this audio format.
                  </audio>
                </li>
              ))}
            </ul>
          )}
        </section>

      </div>
    </main>
  )
}
