'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ContentTheme, Letter } from '@/types'

type LoadState = 'loading' | 'owner-required' | 'ready' | 'error'

interface LetterDraft {
  title: string
  subtitle: string
  display_date: string
  preview: string
  content: string
  cover_image: string
  theme: ContentTheme
  is_featured: boolean
  is_pinned: boolean
  is_published: boolean
}

const emptyDraft: LetterDraft = {
  title: '',
  subtitle: '',
  display_date: '',
  preview: '',
  content: '',
  cover_image: '',
  theme: 'garden',
  is_featured: false,
  is_pinned: false,
  is_published: false,
}

const themeLabels: Record<ContentTheme, string> = {
  garden: 'Garden',
  rose: 'Rose',
  emerald: 'Emerald',
  ivory: 'Ivory',
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isContentTheme(value: unknown): value is ContentTheme {
  return value === 'garden' || value === 'rose' || value === 'emerald' || value === 'ivory'
}

function isLetter(value: unknown): value is Letter {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    (value.subtitle === null || typeof value.subtitle === 'string') &&
    (value.display_date === null || typeof value.display_date === 'string') &&
    typeof value.preview === 'string' &&
    typeof value.content === 'string' &&
    (value.cover_image === null || typeof value.cover_image === 'string') &&
    isContentTheme(value.theme) &&
    typeof value.is_featured === 'boolean' &&
    typeof value.is_pinned === 'boolean' &&
    typeof value.is_published === 'boolean' &&
    typeof value.display_order === 'number' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const value: unknown = await response.json()
  if (!isRecord(value)) throw new Error('The server returned an invalid response.')
  return value
}

function toDraft(letter: Letter): LetterDraft {
  return {
    title: letter.title,
    subtitle: letter.subtitle ?? '',
    display_date: letter.display_date ?? '',
    preview: letter.preview,
    content: letter.content,
    cover_image: letter.cover_image ?? '',
    theme: letter.theme,
    is_featured: letter.is_featured,
    is_pinned: letter.is_pinned,
    is_published: letter.is_published,
  }
}

export function LetterManagementSection() {
  const [state, setState] = useState<LoadState>('loading')
  const [letters, setLetters] = useState<Letter[]>([])
  const [draft, setDraft] = useState<LetterDraft>(emptyDraft)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const loadLetters = useCallback(async () => {
    setState('loading')
    setErrorMessage('')
    try {
      const response = await fetch('/api/admin/letters', { cache: 'no-store' })
      if (response.status === 401) {
        setState('owner-required')
        return
      }
      const payload = await readJson(response)
      if (!response.ok || !Array.isArray(payload.letters) || !payload.letters.every(isLetter)) {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Letters could not be loaded.')
      }
      setLetters(payload.letters)
      setState('ready')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Letters could not be loaded.')
      setState('error')
    }
  }, [])

  useEffect(() => {
    void loadLetters()
  }, [loadLetters])

  const beginNew = () => {
    setEditingId(null)
    setDraft(emptyDraft)
    setFormOpen(true)
    setPreviewOpen(false)
    setErrorMessage('')
    setNotice('')
  }

  const beginEdit = (letter: Letter) => {
    setEditingId(letter.id)
    setDraft(toDraft(letter))
    setFormOpen(true)
    setPreviewOpen(false)
    setErrorMessage('')
    setNotice('')
  }

  const saveLetter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setBusy(true)
    setErrorMessage('')
    setNotice('')
    const payload = {
      ...draft,
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim() || null,
      display_date: draft.display_date.trim() || null,
      preview: draft.preview.trim() || draft.content.replace(/\s+/g, ' ').trim().slice(0, 180),
      content: draft.content.trim(),
      cover_image: draft.cover_image.trim() || null,
    }

    try {
      const response = await fetch('/api/admin/letters', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      })
      const result = await readJson(response)
      if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : 'The letter could not be saved.')
      setNotice(editingId ? 'Letter changes saved.' : 'Letter added.')
      setEditingId(null)
      setDraft(emptyDraft)
      setFormOpen(false)
      setPreviewOpen(false)
      await loadLetters()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The letter could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  const deleteLetter = async (letter: Letter) => {
    if (!window.confirm(`Delete “${letter.title}” permanently?`)) return
    setBusy(true)
    setErrorMessage('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/letters', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: letter.id }),
      })
      const result = await readJson(response)
      if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : 'The letter could not be deleted.')
      setNotice('Letter deleted.')
      if (editingId === letter.id) {
        setEditingId(null)
        setDraft(emptyDraft)
        setFormOpen(false)
      }
      await loadLetters()
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'The letter could not be deleted.')
    } finally {
      setBusy(false)
    }
  }

  const moveLetter = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= letters.length) return
    const reordered = [...letters]
    const [moving] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, moving)
    setBusy(true)
    setErrorMessage('')
    setNotice('')
    try {
      const response = await fetch('/api/admin/letters', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds: reordered.map((letter) => letter.id) }),
      })
      const result = await readJson(response)
      if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : 'Letter order could not be saved.')
      if (!Array.isArray(result.letters) || !result.letters.every(isLetter)) {
        throw new Error('The server returned an invalid letter order.')
      }
      setLetters(result.letters)
      setNotice('Letter order saved.')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Letter order could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="admin-letters" aria-labelledby="admin-letters-title" className="mt-14 border-t border-gold-400/20 pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="admin-letters-title" className="font-serif text-3xl">Letters</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-lavender-300">Write, arrange, preview, and publish the notes shown in the letter archive.</p>
        </div>
        {state === 'ready' && (
          <button type="button" onClick={beginNew} className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-900 transition hover:bg-[#e8d4a2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Add a letter
          </button>
        )}
      </header>

      {notice && <p role="status" className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-4 py-3 text-sm text-emerald-100">{notice}</p>}
      {errorMessage && <p role="alert" className="mt-5 rounded-lg border border-pink-200/30 bg-plum-900 px-4 py-3 text-sm text-pink-100">{errorMessage}</p>}
      {state === 'loading' && <p role="status" className="mt-6 text-sm text-lavender-300">Loading letters…</p>}
      {state === 'error' && <button type="button" onClick={() => void loadLetters()} className="mt-5 rounded-full border border-gold-400/40 px-4 py-2 text-sm">Try again</button>}
      {state === 'owner-required' && (
        <div className="mt-5 rounded-xl border border-gold-400/20 bg-plum-900/70 p-5">
          <p className="text-sm text-lavender-300">Connect the configured Spotify owner account to manage site content.</p>
          <a href="/api/spotify/authorize" className="mt-4 inline-flex rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-900">Connect Spotify owner</a>
        </div>
      )}

      {state === 'ready' && (
        <>
          {letters.length === 0 && <p className="mt-5 rounded-xl border border-gold-400/20 px-4 py-5 text-sm text-lavender-300">No letters have been added yet.</p>}
          <ul className="mt-5 divide-y divide-gold-400/15 border-y border-gold-400/15">
            {letters.map((letter, index) => (
              <li key={letter.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="truncate font-serif text-lg">{letter.title}</p>
                  <p className="mt-1 text-xs text-lavender-300">
                    {letter.is_published ? 'Published' : 'Draft'}{letter.is_pinned ? ' · Pinned' : ''}{letter.is_featured ? ' · Featured' : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy || index === 0 || letters[index - 1]?.is_pinned !== letter.is_pinned} onClick={() => void moveLetter(index, -1)} aria-label={`Move ${letter.title} up`} className="rounded-full border border-gold-400/30 px-3 py-2 text-sm text-gold-400 disabled:opacity-35"><ArrowUp className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" disabled={busy || index === letters.length - 1 || letters[index + 1]?.is_pinned !== letter.is_pinned} onClick={() => void moveLetter(index, 1)} aria-label={`Move ${letter.title} down`} className="rounded-full border border-gold-400/30 px-3 py-2 text-sm text-gold-400 disabled:opacity-35"><ArrowDown className="h-4 w-4" aria-hidden="true" /></button>
                  <button type="button" disabled={busy} onClick={() => beginEdit(letter)} className="rounded-full border border-gold-400/30 px-4 py-2 text-xs">Edit</button>
                  <button type="button" disabled={busy} onClick={() => void deleteLetter(letter)} className="rounded-full border border-pink-200/25 px-4 py-2 text-xs text-pink-100">Delete</button>
                </div>
              </li>
            ))}
          </ul>

          {formOpen && (
            <form onSubmit={saveLetter} className="mt-8 rounded-2xl border border-gold-400/20 bg-plum-900/55 p-5 md:p-7">
              <h3 className="font-serif text-2xl">{editingId ? 'Edit letter' : 'New letter'}</h3>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block text-sm text-lavender-200">
                  Title
                  <input required maxLength={120} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Display date
                  <input maxLength={100} value={draft.display_date} onChange={(event) => setDraft({ ...draft, display_date: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200 md:col-span-2">
                  Subtitle
                  <input maxLength={300} value={draft.subtitle} onChange={(event) => setDraft({ ...draft, subtitle: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200 md:col-span-2">
                  Short preview
                  <textarea rows={2} maxLength={300} value={draft.preview} onChange={(event) => setDraft({ ...draft, preview: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200 md:col-span-2">
                  Letter text
                  <textarea required rows={8} maxLength={50000} value={draft.content} onChange={(event) => setDraft({ ...draft, content: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 leading-6 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Featured image URL (optional)
                  <input type="url" maxLength={2048} value={draft.cover_image} onChange={(event) => setDraft({ ...draft, cover_image: event.target.value })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50" />
                </label>
                <label className="block text-sm text-lavender-200">
                  Decorative theme
                  <select value={draft.theme} onChange={(event) => setDraft({ ...draft, theme: event.target.value as ContentTheme })} className="mt-1 w-full rounded-lg border border-gold-400/25 bg-plum-950/70 px-3 py-2.5 text-ivory-50">
                    {Object.entries(themeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </div>
              <div className="mt-4 flex flex-wrap gap-5 text-sm text-lavender-200">
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.is_published} onChange={(event) => setDraft({ ...draft, is_published: event.target.checked })} /> Published</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.is_pinned} onChange={(event) => setDraft({ ...draft, is_pinned: event.target.checked })} /> Pin to top</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={draft.is_featured} onChange={(event) => setDraft({ ...draft, is_featured: event.target.checked })} /> Featured</label>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="submit" disabled={busy} className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-plum-900 disabled:opacity-50">{busy ? 'Saving…' : 'Save letter'}</button>
                <button type="button" onClick={() => setPreviewOpen((value) => !value)} className="rounded-full border border-gold-400/35 px-5 py-2.5 text-sm">{previewOpen ? 'Hide preview' : 'Preview'}</button>
                <button type="button" onClick={() => { setFormOpen(false); setEditingId(null); setDraft(emptyDraft); setPreviewOpen(false) }} disabled={busy} className="rounded-full border border-white/20 px-5 py-2.5 text-sm text-lavender-200">Cancel</button>
              </div>
              {previewOpen && (
                <article className="letter-paper mt-6 rounded-xl p-6 text-purple-800">
                  {draft.cover_image && <img src={draft.cover_image} alt="" className="mb-5 max-h-64 w-full rounded-lg object-cover" />}
                  {draft.display_date && <p className="font-handwritten text-2xl text-emerald-700">{draft.display_date}</p>}
                  <h4 className="mt-2 font-serif text-3xl">{draft.title || 'Untitled letter'}</h4>
                  {draft.subtitle && <p className="mt-3 font-serif text-lg">{draft.subtitle}</p>}
                  <p className="mt-5 whitespace-pre-line font-serif leading-8">{draft.content || 'Your letter text will appear here.'}</p>
                </article>
              )}
            </form>
          )}
        </>
      )}
    </section>
  )
}
