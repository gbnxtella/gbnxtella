'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Confession, ContentTheme } from '@/types'

type LoadState = 'loading' | 'owner-required' | 'ready' | 'error'

interface ConfessionDraft {
  title: string
  recipient_name: string
  subtitle: string
  content: string
  display_date: string
  theme: ContentTheme
  signature: string
  closing_message: string
  is_published: boolean
}

const emptyDraft: ConfessionDraft = {
  title: '',
  recipient_name: '',
  subtitle: '',
  content: '',
  display_date: '',
  theme: 'garden',
  signature: '',
  closing_message: '',
  is_published: false,
}

const themes: Array<{ value: ContentTheme; label: string }> = [
  { value: 'garden', label: 'Garden' },
  { value: 'rose', label: 'Rose' },
  { value: 'emerald', label: 'Emerald' },
  { value: 'ivory', label: 'Ivory' },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isContentTheme(value: unknown): value is ContentTheme {
  return value === 'garden' || value === 'rose' || value === 'emerald' || value === 'ivory'
}

function isConfession(value: unknown): value is Confession {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.recipient_name === 'string' &&
    (value.subtitle === null || typeof value.subtitle === 'string') &&
    typeof value.content === 'string' &&
    (value.display_date === null || typeof value.display_date === 'string') &&
    isContentTheme(value.theme) &&
    (value.signature === null || typeof value.signature === 'string') &&
    (value.closing_message === null || typeof value.closing_message === 'string') &&
    typeof value.is_published === 'boolean' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const value: unknown = await response.json()
  if (!isRecord(value)) throw new Error('The server returned an invalid response.')
  return value
}

function toDraft(confession: Confession): ConfessionDraft {
  return {
    title: confession.title,
    recipient_name: confession.recipient_name,
    subtitle: confession.subtitle ?? '',
    content: confession.content,
    display_date: confession.display_date ?? '',
    theme: confession.theme,
    signature: confession.signature ?? '',
    closing_message: confession.closing_message ?? '',
    is_published: confession.is_published,
  }
}

export function ConfessionManagementSection() {
  const [state, setState] = useState<LoadState>('loading')
  const [confessions, setConfessions] = useState<Confession[]>([])
  const [draft, setDraft] = useState<ConfessionDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const loadConfessions = useCallback(async () => {
    setState('loading')
    setErrorMessage('')
    try {
      const response = await fetch('/api/admin/confession', { cache: 'no-store' })
      if (response.status === 401) {
        setState('owner-required')
        return
      }
      const payload = await readJson(response)
      if (!response.ok || !Array.isArray(payload.confessions) || !payload.confessions.every(isConfession)) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Confessions could not be loaded.')
      }
      setConfessions(payload.confessions)
      setState('ready')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Confessions could not be loaded.')
      setState('error')
    }
  }, [])

  useEffect(() => {
    void loadConfessions()
  }, [loadConfessions])

  const beginNew = () => {
    setEditingId(null)
    setDraft(emptyDraft)
    setFormOpen(true)
    setPreviewOpen(false)
    setNotice('')
    setErrorMessage('')
  }

  const saveConfession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setNotice('')
    setErrorMessage('')
    const payload = {
      ...draft,
      title: draft.title.trim(),
      recipient_name: draft.recipient_name.trim(),
      subtitle: draft.subtitle.trim() || null,
      content: draft.content.trim(),
      display_date: draft.display_date.trim() || null,
      signature: draft.signature.trim() || null,
      closing_message: draft.closing_message.trim() || null,
    }

    try {
      const response = await fetch('/api/admin/confession', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      })
      const result = await readJson(response)
      if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : 'The confession could not be saved.')
      setNotice(draft.is_published ? 'Confession published.' : 'Confession draft saved.')
      setEditingId(null)
      setDraft(emptyDraft)
      setFormOpen(false)
      setPreviewOpen(false)
      await loadConfessions()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The confession could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="admin-confession" aria-labelledby="admin-confession-title" className="mt-14 border-t border-gold-400/20 pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="admin-confession-title" className="font-serif text-3xl">Confession</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-lavender-300">Edit the published letter or prepare a replacement as a draft before publishing it.</p>
        </div>
        {state === 'ready' && (
          <button type="button" onClick={beginNew} className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-900 transition hover:bg-[#e8d4a2]">
            Write a replacement
          </button>
        )}
      </header>

      {notice && <p role="status" className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-100">{notice}</p>}
      {errorMessage && <p role="alert" className="mt-5 rounded-lg border border-pink-200/30 bg-plum-900 px-4 py-3 text-sm text-pink-100">{errorMessage}</p>}
      {state === 'loading' && <p role="status" className="mt-6 text-sm text-lavender-300">Loading confession…</p>}
      {state === 'error' && <button type="button" onClick={() => void loadConfessions()} className="mt-5 rounded-full border border-gold-400/40 px-4 py-2 text-sm">Try again</button>}
      {state === 'owner-required' && (
        <div className="mt-5 rounded-xl border border-gold-400/20 bg-plum-900/70 p-5">
          <p className="text-sm text-lavender-300">Connect the configured Spotify owner account to manage site content.</p>
          <a href="/api/spotify/authorize" className="mt-4 inline-flex rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-900">Connect Spotify owner</a>
        </div>
      )}

      {state === 'ready' && (
        <>
          <ul className="mt-5 divide-y divide-gold-400/15 border-y border-gold-400/15">
            {confessions.map((confession) => (
              <li key={confession.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="truncate font-serif text-lg">{confession.title}</p>
                  <p className="mt-1 text-xs text-lavender-300">{confession.is_published ? 'Published' : 'Draft'} · Updated {new Date(confession.updated_at).toLocaleDateString()}</p>
                </div>
                <button type="button" disabled={busy} onClick={() => { setEditingId(confession.id); setDraft(toDraft(confession)); setFormOpen(true); setPreviewOpen(false); setNotice(''); setErrorMessage('') }} className="rounded-full border border-gold-400/30 px-4 py-2 text-xs">Edit</button>
              </li>
            ))}
          </ul>
          {confessions.length === 0 && <p className="mt-5 text-sm text-lavender-300">No confession record exists. Write one below to publish it.</p>}

          {(formOpen || confessions.length === 0) && (
            <form onSubmit={saveConfession} className="mt-8 rounded-2xl border border-gold-400/20 bg-plum-900/55 p-5 md:p-7">
              <h3 className="font-serif text-2xl">{editingId ? 'Edit confession' : 'New confession'}</h3>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block text-sm text-lavender-200">
                  Title
                  <input required maxLength={160} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Recipient
                  <input required maxLength={160} value={draft.recipient_name} onChange={(event) => setDraft({ ...draft, recipient_name: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200 md:col-span-2">
                  Subtitle
                  <input maxLength={300} value={draft.subtitle} onChange={(event) => setDraft({ ...draft, subtitle: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Display date
                  <input maxLength={300} value={draft.display_date} onChange={(event) => setDraft({ ...draft, display_date: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Decorative theme
                  <select value={draft.theme} onChange={(event) => setDraft({ ...draft, theme: event.target.value as ContentTheme })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50">
                    {themes.map((theme) => <option key={theme.value} value={theme.value}>{theme.label}</option>)}
                  </select>
                </label>
                <label className="block text-sm text-lavender-200 md:col-span-2">
                  Complete message
                  <textarea required rows={9} maxLength={50000} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 leading-6 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Signature
                  <input maxLength={300} value={draft.signature} onChange={(event) => setDraft({ ...draft, signature: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Closing message
                  <input maxLength={1000} value={draft.closing_message} onChange={(event) => setDraft({ ...draft, closing_message: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
              </div>
              <label className="mt-4 inline-flex items-center gap-2 text-sm text-lavender-200">
                <input type="checkbox" checked={draft.is_published} onChange={(event) => setDraft({ ...draft, is_published: event.target.checked })} />
                Publish this confession (replaces the currently published one)
              </label>
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="submit" disabled={busy} className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-900 disabled:opacity-50">{busy ? 'Saving…' : draft.is_published ? 'Save and publish' : 'Save draft'}</button>
                <button type="button" onClick={() => setPreviewOpen((value) => !value)} className="rounded-full border border-gold-400/35 px-5 py-2.5 text-sm">{previewOpen ? 'Hide preview' : 'Preview'}</button>
                <button type="button" onClick={() => { setFormOpen(false); setEditingId(null); setDraft(emptyDraft); setPreviewOpen(false) }} disabled={busy} className="rounded-full border border-white/20 px-5 py-2.5 text-sm text-lavender-200">Cancel</button>
              </div>
              {previewOpen && (
                <article className="letter-paper mt-6 rounded-xl p-6 text-purple-800">
                  <p className="font-handwritten text-2xl text-emerald-700">For {draft.recipient_name || 'your recipient'}</p>
                  {draft.display_date && <p className="mt-2 text-sm">{draft.display_date}</p>}
                  <h4 className="mt-2 font-serif text-3xl">{draft.title || 'Untitled confession'}</h4>
                  {draft.subtitle && <p className="mt-3 font-serif text-lg">{draft.subtitle}</p>}
                  <p className="mt-5 whitespace-pre-line font-serif leading-8">{draft.content || 'Your confession will appear here.'}</p>
                  {draft.signature && <p className="mt-6 text-right font-serif text-xl text-emerald-700">{draft.signature}</p>}
                  {draft.closing_message && <p className="mt-2 text-right font-handwritten text-2xl text-emerald-700">{draft.closing_message}</p>}
                </article>
              )}
            </form>
          )}
        </>
      )}
    </section>
  )
}
