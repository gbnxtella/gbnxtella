'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Download,
  Heart,
  ImagePlus,
  Redo2,
  RotateCcw,
  Search,
  Trash2,
  Undo2,
} from 'lucide-react'
import { ProcessedPhoto } from '@/components/photobooth/ProcessedPhoto'
import {
  DEFAULT_STRIP_OPTIONS,
  STICKERS,
  STRIP_FORMATS,
  STRIP_TEMPLATES,
  getStripCanvasDimensions,
  renderPhotoStrip,
} from '@/lib/photobooth/strip'
import type {
  StripDecoration,
  StripFormat,
  StripOptions,
  StripPhoto,
  StripTemplate,
} from '@/lib/photobooth/strip'
import { createFilterSample } from '@/lib/photobooth/filters'

type StripComposerProps = {
  photos: readonly StripPhoto[]
  selectedIds: string[]
  onSelectionChange: (ids: string[]) => void
  initialTemplateId?: string
  onTemplateChange?: (templateId: string) => void
}

type GalleryCategory = 'All' | 'Favorites' | 'Recent' | StripTemplate['category']
type ExportType = 'png' | 'jpeg'

const FAVORITES_KEY = 'ella-photobooth-layout-favorites'
const RECENTS_KEY = 'ella-photobooth-layout-recents'
const sampleData = createFilterSample()

function defaultOptions(template: StripTemplate): StripOptions {
  return {
    ...DEFAULT_STRIP_OPTIONS,
    format: template.format,
    backgroundColor: template.background,
    paperColor: template.paper,
    textColor: template.ink,
    borderColor: template.accent,
    texture: 'none',
    decorations: template.decorations.map((decoration) => ({ ...decoration })),
  }
}

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function TemplateThumbnail({ template }: { template: StripTemplate }) {
  const [previewUrl, setPreviewUrl] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    const samplePhotos = Array.from({ length: template.slots }, (_, index): StripPhoto => ({
      id: `template-preview-${index}`,
      data: sampleData,
      filterId: 'original',
      intensity: 1,
      createdAt: 0,
    }))
    void renderPhotoStrip(samplePhotos, template.id, defaultOptions(template), 96)
      .then((canvas) => {
        if (active) setPreviewUrl(canvas.toDataURL('image/png'))
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => { active = false }
  }, [template])

  return (
    <div className="grid h-28 place-items-center overflow-hidden rounded-lg bg-[linear-gradient(135deg,#24152f,#49365b)] p-2">
      {previewUrl
        ? <img src={previewUrl} alt="" aria-hidden="true" className="max-h-full max-w-full object-contain shadow-lg" />
        : <div className={`grid h-16 w-12 place-items-center rounded border border-gold-400/25 ${failed ? 'text-pink-100' : 'bg-plum-900/70 text-gold-400'}`}>
            {failed ? '!' : <ImagePlus className="h-4 w-4" />}
          </div>}
    </div>
  )
}

export function StripComposer({ photos, selectedIds, onSelectionChange, initialTemplateId = 'classic-vintage', onTemplateChange }: StripComposerProps) {
  const [templateId, setTemplateId] = useState(initialTemplateId)
  const [options, setOptions] = useState<StripOptions>(() => defaultOptions(STRIP_TEMPLATES[0]))
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [ready, setReady] = useState(false)
  const [exportType, setExportType] = useState<ExportType>('png')
  const [activeCategory, setActiveCategory] = useState<GalleryCategory>('All')
  const [formatFilter, setFormatFilter] = useState<StripFormat | 'all'>('all')
  const [templateSearch, setTemplateSearch] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [recents, setRecents] = useState<string[]>([])
  const [preferencesLoaded, setPreferencesLoaded] = useState(false)
  const [cropByPhoto, setCropByPhoto] = useState<Record<string, { zoom: number; x: number; y: number }>>({})
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null)
  const [selectedDecorationId, setSelectedDecorationId] = useState<string | null>(null)
  const [history, setHistory] = useState<StripOptions[]>([])
  const [future, setFuture] = useState<StripOptions[]>([])
  const previewVersion = useRef(0)
  const previewRef = useRef<HTMLDivElement>(null)
  const draggingIdRef = useRef<string | null>(null)

  const template = STRIP_TEMPLATES.find((item) => item.id === templateId) ?? STRIP_TEMPLATES[0]

  useEffect(() => {
    if (STRIP_TEMPLATES.some((item) => item.id === initialTemplateId)) {
      setTemplateId(initialTemplateId)
      const nextTemplate = STRIP_TEMPLATES.find((item) => item.id === initialTemplateId)
      if (nextTemplate) setOptions(defaultOptions(nextTemplate))
    }
  }, [initialTemplateId])
  const selectedPhotos = useMemo(
    () => selectedIds
      .map((id) => photos.find((photo) => photo.id === id))
      .filter((photo): photo is StripPhoto => Boolean(photo))
      .slice(0, template.slots)
      .map((photo) => ({
        ...photo,
        cropZoom: cropByPhoto[photo.id]?.zoom ?? photo.cropZoom ?? 1,
        cropX: cropByPhoto[photo.id]?.x ?? photo.cropX ?? 0,
        cropY: cropByPhoto[photo.id]?.y ?? photo.cropY ?? 0,
      })),
    [photos, selectedIds, template.slots, cropByPhoto],
  )

  useEffect(() => {
    if (selectedIds.length > template.slots) onSelectionChange(selectedIds.slice(0, template.slots))
  }, [onSelectionChange, selectedIds, template.slots])

  const galleryTemplates = useMemo(() => {
    const query = templateSearch.trim().toLocaleLowerCase()
    let matches = STRIP_TEMPLATES.filter((item) => {
      if (activeCategory === 'Favorites' && !favorites.includes(item.id)) return false
      if (activeCategory === 'Recent' && !recents.includes(item.id)) return false
      if (activeCategory !== 'All' && activeCategory !== 'Favorites' && activeCategory !== 'Recent' && item.category !== activeCategory) return false
      if (formatFilter !== 'all' && formatFilter !== 'custom' && item.format !== formatFilter) return false
      return !query || item.name.toLocaleLowerCase().includes(query) || item.category.toLocaleLowerCase().includes(query)
    })
    if (activeCategory === 'Recent') matches = [...matches].sort((a, b) => recents.indexOf(a.id) - recents.indexOf(b.id))
    return matches
  }, [activeCategory, favorites, formatFilter, recents, templateSearch])

  useEffect(() => {
    try {
      const savedFavorites = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]') as unknown
      const savedRecents = JSON.parse(window.localStorage.getItem(RECENTS_KEY) || '[]') as unknown
      if (Array.isArray(savedFavorites)) setFavorites(savedFavorites.filter((id): id is string => typeof id === 'string'))
      if (Array.isArray(savedRecents)) setRecents(savedRecents.filter((id): id is string => typeof id === 'string').slice(0, 12))
    } catch {
      setFavorites([])
      setRecents([])
    }
    setPreferencesLoaded(true)
  }, [])

  useEffect(() => {
    if (!preferencesLoaded) return
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
      window.localStorage.setItem(RECENTS_KEY, JSON.stringify(recents))
    } catch {
      return
    }
  }, [favorites, recents, preferencesLoaded])

  useEffect(() => {
    const version = ++previewVersion.current
    setError('')
    setReady(false)
    if (!selectedPhotos.length) {
      setPreviewUrl('')
      setReady(true)
      return
    }
    const previewOptions = {
      ...options,
      transparentBackground: options.transparentBackground && exportType === 'png',
    }
    void renderPhotoStrip(selectedPhotos, templateId, previewOptions, 480)
      .then((canvas) => {
        if (version !== previewVersion.current) return
        setPreviewUrl(canvas.toDataURL('image/png'))
        setReady(true)
      })
      .catch((cause: unknown) => {
        if (version !== previewVersion.current) return
        setError(cause instanceof Error ? cause.message : 'The composition preview could not be created.')
        setReady(true)
      })
    return () => { previewVersion.current += 1 }
  }, [selectedPhotos, templateId, options, exportType])

  const updateOptions = (patch: Partial<StripOptions>) => {
    setHistory((current) => [...current.slice(-29), options])
    setFuture([])
    setOptions((current) => ({ ...current, ...patch }))
  }

  const selectTemplate = (next: StripTemplate) => {
    setTemplateId(next.id)
    onTemplateChange?.(next.id)
    setReplacingIndex(null)
    setSelectedDecorationId(null)
    setOptions((current) => ({
      ...current,
      format: next.format,
      backgroundColor: next.background,
      paperColor: next.paper,
      textColor: next.ink,
      borderColor: next.accent,
      texture: 'none',
      decorations: next.decorations.map((decoration) => ({ ...decoration })),
    }))
    if (selectedIds.length > next.slots) onSelectionChange(selectedIds.slice(0, next.slots))
    setRecents((current) => [next.id, ...current.filter((id) => id !== next.id)].slice(0, 12))
    setError('')
  }

  const resetDesign = () => {
    updateOptions(defaultOptions(template))
    setError('')
  }

  const undo = () => {
    const previous = history[history.length - 1]
    if (!previous) return
    setFuture((current) => [options, ...current].slice(0, 30))
    setHistory((current) => current.slice(0, -1))
    setOptions(previous)
  }

  const redo = () => {
    const next = future[0]
    if (!next) return
    setHistory((current) => [...current.slice(-29), options])
    setFuture((current) => current.slice(1))
    setOptions(next)
  }

  const toggleFavorite = (id: string) => {
    setFavorites((current) => current.includes(id)
      ? current.filter((item) => item !== id)
      : [id, ...current])
  }

  const togglePhoto = (id: string) => {
    if (replacingIndex !== null) {
      if (selectedIds.some((selected, index) => selected === id && index !== replacingIndex)) {
        setError('A photo can only appear once in this composition.')
        return
      }
      const next = [...selectedIds]
      next[replacingIndex] = id
      onSelectionChange(next)
      setReplacingIndex(null)
      setError('')
      return
    }
    if (selectedIds.includes(id)) {
      onSelectionChange(selectedIds.filter((selected) => selected !== id))
      setError('')
      return
    }
    if (selectedIds.length >= template.slots) {
      setError(`This layout holds ${template.slots} photos. Choose a larger template to add more.`)
      return
    }
    onSelectionChange([...selectedIds, id])
    setError('')
  }

  const removePhoto = (id: string) => {
    onSelectionChange(selectedIds.filter((selected) => selected !== id))
    setCropByPhoto((current) => {
      const next = { ...current }
      delete next[id]
      return next
    })
  }

  const movePhoto = (index: number, direction: -1 | 1) => {
    const destination = index + direction
    if (destination < 0 || destination >= selectedIds.length) return
    const reordered = [...selectedIds]
    ;[reordered[index], reordered[destination]] = [reordered[destination], reordered[index]]
    onSelectionChange(reordered)
  }

  const updateCrop = (photoId: string, key: 'zoom' | 'x' | 'y', value: number) => {
    setCropByPhoto((current) => {
      const previous = current[photoId] ?? { zoom: 1, x: 0, y: 0 }
      return { ...current, [photoId]: { ...previous, [key]: value } }
    })
  }

  const addSticker = (stickerId: string) => {
    const sticker = STICKERS.find((item) => item.id === stickerId)
    if (!sticker) return
    const decoration: StripDecoration = {
      id: `${sticker.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stickerId: sticker.id,
      x: 50,
      y: 36,
      size: 9,
      rotation: 0,
      layer: 'over-text',
      color: sticker.color,
    }
    updateOptions({ decorations: [...options.decorations, decoration] })
    setSelectedDecorationId(decoration.id)
  }

  const updateDecoration = (id: string, patch: Partial<StripDecoration>) => {
    updateOptions({
      decorations: options.decorations.map((decoration) => decoration.id === id ? { ...decoration, ...patch } : decoration),
    })
  }

  const handlePreviewPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const draggingId = draggingIdRef.current
    if (!draggingId || !previewRef.current) return
    const rect = previewRef.current.getBoundingClientRect()
    const x = Math.max(2, Math.min(98, ((event.clientX - rect.left) / rect.width) * 100))
    const y = Math.max(2, Math.min(98, ((event.clientY - rect.top) / rect.height) * 100))
    setOptions((current) => ({
      ...current,
      decorations: current.decorations.map((decoration) => decoration.id === draggingId ? { ...decoration, x, y } : decoration),
    }))
  }

  const moveDecorationByKeyboard = (event: ReactKeyboardEvent<HTMLButtonElement>, decoration: StripDecoration) => {
    const changes: Partial<StripDecoration> = {}
    if (event.key === 'ArrowLeft') changes.x = Math.max(2, decoration.x - 1)
    else if (event.key === 'ArrowRight') changes.x = Math.min(98, decoration.x + 1)
    else if (event.key === 'ArrowUp') changes.y = Math.max(2, decoration.y - 1)
    else if (event.key === 'ArrowDown') changes.y = Math.min(98, decoration.y + 1)
    else return
    event.preventDefault()
    updateDecoration(decoration.id, changes)
  }

  const download = async () => {
    if (!selectedPhotos.length) return
    setExporting(true)
    setError('')
    try {
      const exportOptions = {
        ...options,
        transparentBackground: exportType === 'png' && options.transparentBackground,
      }
      const canvas = await renderPhotoStrip(selectedPhotos, templateId, exportOptions, 2400)
      const mimeType = exportType === 'png' ? 'image/png' : 'image/jpeg'
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result
          ? resolve(result)
          : reject(new Error('The high-resolution composition could not be encoded.')), mimeType, 0.96)
      })
      saveBlob(blob, `ella-memory-${Date.now()}.${exportType === 'png' ? 'png' : 'jpg'}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The composition could not be downloaded.')
    } finally {
      setExporting(false)
    }
  }

  const selectedDecoration = options.decorations.find((item) => item.id === selectedDecorationId)
  const dimensions = getStripCanvasDimensions(options.format, 2400, options.customWidthIn, options.customHeightIn)
  const formatRatio = dimensions.width / dimensions.height
  const categoryTabs: GalleryCategory[] = ['All', 'Favorites', 'Recent', 'Classic strips', 'Instant film', 'Photo grids', 'Romantic', 'Keepsakes']

  return (
    <section aria-labelledby="strip-heading" className="space-y-6 border-t border-gold-400/20 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs uppercase tracking-[0.2em] text-gold-400">A tiny creative studio</p>
          <h2 id="strip-heading" className="font-serif text-3xl md:text-4xl">Make a memory worth keeping</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-lavender-300">Choose a print, arrange your photographs, and make the details yours. Everything is composed locally in your browser.</p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-gold-400/25 px-3 py-2 text-xs text-lavender-300">
          <span>{selectedPhotos.length} / {template.slots} photos</span><span className="text-gold-400">·</span><span>{STRIP_TEMPLATES.length} designs</span>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
        <div className="min-w-0 space-y-5">
          <section aria-labelledby="template-gallery-heading" className="space-y-4 rounded-2xl border border-gold-400/20 bg-plum-900/55 p-4 md:p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 id="template-gallery-heading" className="font-serif text-2xl">Find your layout</h3>
                <p className="mt-1 text-xs text-lavender-300">Actual composition previews · {galleryTemplates.length} shown</p>
              </div>
              <label className="flex min-h-10 items-center gap-2 rounded-lg border border-gold-400/20 bg-plum-900 px-3">
                <Search className="h-4 w-4 text-gold-400" />
                <span className="sr-only">Search templates</span>
                <input value={templateSearch} onChange={(event) => setTemplateSearch(event.target.value)} placeholder="Search designs" className="w-36 bg-transparent text-xs text-ivory-50 outline-none placeholder:text-lavender-300/70" />
              </label>
            </div>

            <div role="group" aria-label="Template categories" className="flex gap-2 overflow-x-auto pb-2">
              {categoryTabs.map((category) => (
                <button key={category} type="button" onClick={() => setActiveCategory(category)} aria-pressed={activeCategory === category} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${activeCategory === category ? 'border-gold-400 bg-gold-400 text-purple-800' : 'border-gold-400/25 text-lavender-300 hover:border-gold-400/60 hover:text-ivory-50'}`}>
                  {category}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-lavender-300">Print format</span>
              <button type="button" onClick={() => setFormatFilter('all')} aria-pressed={formatFilter === 'all'} className={`min-h-8 rounded-full border px-3 text-[11px] ${formatFilter === 'all' ? 'border-gold-400/70 text-gold-400' : 'border-gold-400/20 text-lavender-300'}`}>All</button>
              {STRIP_FORMATS.map((format) => (
                <button key={format.id} type="button" onClick={() => setFormatFilter(format.id)} aria-pressed={formatFilter === format.id} className={`min-h-8 rounded-full border px-3 text-[11px] ${formatFilter === format.id ? 'border-gold-400/70 text-gold-400' : 'border-gold-400/20 text-lavender-300'}`}>
                  {format.id === 'custom' ? 'Custom' : format.id}
                </button>
              ))}
            </div>

            <div className="grid max-h-[38rem] min-w-0 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 2xl:grid-cols-4">
              {galleryTemplates.map((item) => {
                const selected = templateId === item.id
                const favorite = favorites.includes(item.id)
                return (
                  <article key={item.id} className={`relative min-w-0 rounded-xl border p-2 transition ${selected ? 'border-gold-400 bg-gold-400/10' : 'border-gold-400/15 bg-plum-900/65 hover:border-gold-400/55'}`}>
                    <button type="button" onClick={() => selectTemplate(item)} aria-pressed={selected} className="block w-full min-w-0 rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400">
                      <TemplateThumbnail template={item} />
                      <span className="mt-2 block truncate pr-7 text-xs font-semibold text-ivory-50">{item.name}</span>
                      <span className="mt-1 flex flex-wrap gap-x-1.5 text-[10px] leading-4 text-lavender-300">
                        <span>{item.category}</span><span>·</span><span>{item.slots} slots</span><span>·</span><span>{STRIP_FORMATS.find((format) => format.id === item.format)?.ratio ?? 'custom'}</span>
                      </span>
                      {selected && <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-gold-400"><Check className="h-3 w-3" /> Selected</span>}
                    </button>
                    <button type="button" onClick={() => toggleFavorite(item.id)} aria-label={`${favorite ? 'Remove' : 'Add'} ${item.name} ${favorite ? 'from' : 'to'} favorites`} aria-pressed={favorite} className={`absolute right-2 top-[7.6rem] grid h-8 w-8 place-items-center rounded-full bg-plum-900/90 ${favorite ? 'text-pink-200' : 'text-lavender-300 hover:text-pink-200'}`}>
                      <Heart className="h-4 w-4" fill={favorite ? 'currentColor' : 'none'} />
                    </button>
                  </article>
                )
              })}
              {!galleryTemplates.length && <p className="col-span-full rounded-xl border border-dashed border-gold-400/20 p-5 text-center text-sm text-lavender-300">No layouts match those filters.</p>}
            </div>
          </section>

          <section aria-labelledby="photos-heading" className="space-y-4 rounded-2xl border border-gold-400/20 bg-plum-900/55 p-4 md:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 id="photos-heading" className="font-serif text-2xl">Choose your photographs</h3>
                <p className="mt-1 text-xs text-lavender-300">Select up to {template.slots}; choose Replace to swap a specific frame.</p>
              </div>
              {replacingIndex !== null && <button type="button" onClick={() => setReplacingIndex(null)} className="min-h-9 rounded-full border border-pink-100/30 px-3 text-xs text-pink-100">Cancel replace</button>}
            </div>
            {photos.length
              ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.map((photo) => {
                    const selected = selectedIds.includes(photo.id)
                    const index = selectedIds.indexOf(photo.id)
                    return (
                      <button key={photo.id} type="button" onClick={() => togglePhoto(photo.id)} aria-pressed={selected} className={`relative aspect-[4/3] overflow-hidden rounded-xl border-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${selected ? 'border-gold-400' : 'border-gold-400/20 hover:border-gold-400/60'}`}>
                        <ProcessedPhoto photo={photo} alt={`Photo captured ${new Date(photo.createdAt).toLocaleString()}`} className="h-full w-full object-cover" />
                        <span className={`absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${selected ? 'bg-gold-400 text-purple-800' : 'bg-plum-900/85 text-ivory-50'}`}>
                          {selected ? index + 1 : <ImagePlus className="h-4 w-4" />}
                        </span>
                        {replacingIndex !== null && <span className="absolute inset-x-1 bottom-1 rounded bg-plum-900/85 px-1 py-1 text-center text-[10px] text-gold-400">Replace frame {replacingIndex + 1}</span>}
                      </button>
                    )
                  })}
                </div>
              : <div className="rounded-xl border border-dashed border-gold-400/25 p-5 text-sm text-lavender-300">Take a photo and it will appear here for your composition.</div>}

            {selectedPhotos.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-sm font-semibold text-ivory-50">Frame order and crop</h4>
                {selectedPhotos.map((photo, index) => (
                  <div key={photo.id} className="grid grid-cols-[auto_3.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-gold-400/15 bg-plum-900/55 p-2 sm:gap-3">
                    <span className="w-5 text-center text-xs text-gold-400">{index + 1}</span>
                    <ProcessedPhoto photo={photo} alt="" className="h-10 w-14 rounded object-cover" />
                    <div className="min-w-0 space-y-1">
                      <span className="block truncate text-[11px] text-lavender-300">{new Date(photo.createdAt).toLocaleTimeString()}</span>
                      <label className="flex items-center gap-2 text-[10px] text-lavender-300">
                        <span>Zoom</span>
                        <input type="range" min="1" max="2.5" step="0.05" value={photo.cropZoom ?? 1} onChange={(event) => updateCrop(photo.id, 'zoom', Number(event.target.value))} aria-label={`Crop zoom for frame ${index + 1}`} className="min-w-0 flex-1 accent-[#D6B56D]" />
                      </label>
                      <label className="flex items-center gap-2 text-[10px] text-lavender-300">
                        <span>Horizontal crop</span>
                        <input type="range" min="-1" max="1" step="0.05" value={photo.cropX ?? 0} onChange={(event) => updateCrop(photo.id, 'x', Number(event.target.value))} aria-label={`Horizontal crop for frame ${index + 1}`} className="min-w-0 flex-1 accent-[#D6B56D]" />
                      </label>
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <button type="button" onClick={() => { setReplacingIndex(index); setError('') }} aria-label={`Replace frame ${index + 1}`} className="grid h-8 w-8 place-items-center rounded-full text-gold-400 hover:bg-emerald-800"><RotateCcw className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => movePhoto(index, -1)} disabled={index === 0} aria-label={`Move frame ${index + 1} earlier`} className="grid h-8 w-8 place-items-center rounded-full text-ivory-50 hover:bg-emerald-800 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => movePhoto(index, 1)} disabled={index === selectedPhotos.length - 1} aria-label={`Move frame ${index + 1} later`} className="grid h-8 w-8 place-items-center rounded-full text-ivory-50 hover:bg-emerald-800 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={() => removePhoto(photo.id)} aria-label={`Remove frame ${index + 1}`} className="grid h-8 w-8 place-items-center rounded-full text-pink-100 hover:bg-emerald-800"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-4">
          <section aria-labelledby="preview-heading" className="space-y-4 rounded-2xl border border-gold-400/25 bg-plum-900/70 p-4 shadow-[0_24px_70px_rgba(13,7,18,.25)] md:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 id="preview-heading" className="font-serif text-2xl">Your composition</h3>
                <p className="mt-1 text-xs text-lavender-300">{ready ? 'Preview matches the local export' : 'Updating preview…'}</p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={undo} disabled={!history.length} aria-label="Undo studio change" className="grid h-9 w-9 place-items-center rounded-full border border-gold-400/20 text-lavender-300 hover:text-gold-400 disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
                <button type="button" onClick={redo} disabled={!future.length} aria-label="Redo studio change" className="grid h-9 w-9 place-items-center rounded-full border border-gold-400/20 text-lavender-300 hover:text-gold-400 disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
                <button type="button" onClick={resetDesign} aria-label="Reset design to template defaults" className="grid h-9 w-9 place-items-center rounded-full border border-gold-400/20 text-lavender-300 hover:text-gold-400"><RotateCcw className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="max-h-[38rem] overflow-auto rounded-xl border border-gold-400/15 bg-[linear-gradient(45deg,#554363_25%,transparent_25%),linear-gradient(-45deg,#554363_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#554363_75%),linear-gradient(-45deg,transparent_75%,#554363_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0] p-3">
              <div
                ref={previewRef}
                onPointerMove={handlePreviewPointerMove}
                onPointerUp={() => { draggingIdRef.current = null }}
                onPointerCancel={() => { draggingIdRef.current = null }}
                style={{ aspectRatio: String(formatRatio) }}
                className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-lg shadow-[0_14px_38px_rgba(0,0,0,.28)]"
              >
                {previewUrl
                  ? <img src={previewUrl} alt={`${template.name} composition preview`} className="absolute inset-0 h-full w-full object-fill" />
                  : <div className="absolute inset-0 grid place-items-center bg-plum-900/80 px-5 text-center text-sm text-lavender-300">{selectedPhotos.length ? 'Preparing your preview…' : 'Select a photograph to begin your composition.'}</div>}
                {options.decorations.map((decoration) => {
                  const sticker = STICKERS.find((item) => item.id === decoration.stickerId)
                  if (!sticker) return null
                  const selected = selectedDecorationId === decoration.id
                  return (
                    <button
                      key={decoration.id}
                      type="button"
                      onPointerDown={(event) => {
                        event.preventDefault()
                        event.currentTarget.setPointerCapture(event.pointerId)
                        setHistory((current) => [...current.slice(-29), options])
                        setFuture([])
                        draggingIdRef.current = decoration.id
                        setSelectedDecorationId(decoration.id)
                      }}
                      onPointerUp={() => { draggingIdRef.current = null }}
                      onKeyDown={(event) => moveDecorationByKeyboard(event, decoration)}
                      onClick={() => setSelectedDecorationId(decoration.id)}
                      aria-label={`${sticker.name} decoration; drag or use arrow keys to move`}
                      style={{
                        left: `${decoration.x}%`,
                        top: `${decoration.y}%`,
                        fontSize: `clamp(18px, ${decoration.size * 0.35}vw, 46px)`,
                        color: decoration.color,
                        transform: `translate(-50%, -50%) rotate(${decoration.rotation}deg)`,
                        touchAction: 'none',
                      }}
                      className={`absolute z-10 rounded-full px-1 leading-none drop-shadow-md ${selected ? 'outline outline-1 outline-gold-400 outline-offset-2' : ''}`}
                    >
                      {sticker.symbol}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-lavender-300">
              <span>{STRIP_FORMATS.find((format) => format.id === options.format)?.label}</span>
              <span>{dimensions.width} × {dimensions.height} px export</span>
            </div>
          </section>

          <section aria-labelledby="customize-heading" className="space-y-4 rounded-2xl border border-gold-400/20 bg-plum-900/55 p-4 md:p-5">
            <h3 id="customize-heading" className="font-serif text-2xl">Make it yours</h3>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-lavender-300">Print format</span>
              <select value={options.format} onChange={(event) => {
                const format = STRIP_FORMATS.find((item) => item.id === event.target.value)?.id
                if (format) updateOptions({ format })
              }} className="min-h-11 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50 outline-none focus:border-gold-400">
                {STRIP_FORMATS.map((format) => <option key={format.id} value={format.id}>{format.label}</option>)}
              </select>
            </label>
            {options.format === 'custom' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1.5 text-xs text-lavender-300"><span>Width (inches)</span><input type="number" min="1" max="36" step="0.25" value={options.customWidthIn} onChange={(event) => updateOptions({ customWidthIn: Math.max(1, Math.min(36, Number(event.target.value) || 1)) })} className="min-h-10 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50" /></label>
                <label className="space-y-1.5 text-xs text-lavender-300"><span>Height (inches)</span><input type="number" min="1" max="36" step="0.25" value={options.customHeightIn} onChange={(event) => updateOptions({ customHeightIn: Math.max(1, Math.min(36, Number(event.target.value) || 1)) })} className="min-h-10 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50" /></label>
              </div>
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-lavender-300">Caption</span>
              <input value={options.caption} maxLength={72} onChange={(event) => updateOptions({ caption: event.target.value })} className="min-h-11 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50 outline-none focus:border-gold-400" />
            </label>
            <div className="grid grid-cols-[1fr_auto] items-center gap-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-lavender-300">Additional text</span>
                <input value={options.customText} maxLength={80} onChange={(event) => updateOptions({ customText: event.target.value })} placeholder="Write a little note" className="min-h-11 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50 outline-none focus:border-gold-400" />
              </label>
              <label className="mt-5 flex items-center gap-2 text-xs text-ivory-50"><input type="checkbox" checked={options.showCustomText} onChange={(event) => updateOptions({ showCustomText: event.target.checked })} className="accent-[#D6B56D]" /> Show</label>
            </div>
            <label className="flex min-h-10 items-center gap-2 text-sm text-ivory-50"><input type="checkbox" checked={options.showDate} onChange={(event) => updateOptions({ showDate: event.target.checked })} className="accent-[#D6B56D]" /> Add the date</label>
            {options.showDate && <label className="block space-y-1.5"><span className="text-xs text-lavender-300">Date text</span><input value={options.dateText} maxLength={32} onChange={(event) => updateOptions({ dateText: event.target.value })} className="min-h-10 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50" /></label>}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex items-center justify-between gap-2 text-xs text-ivory-50"><span>Canvas</span><input type="color" value={options.backgroundColor} onChange={(event) => updateOptions({ backgroundColor: event.target.value })} aria-label="Canvas background color" className="h-9 w-12 cursor-pointer rounded bg-transparent" /></label>
              <label className="flex items-center justify-between gap-2 text-xs text-ivory-50"><span>Paper</span><input type="color" value={options.paperColor} onChange={(event) => updateOptions({ paperColor: event.target.value })} aria-label="Paper color" className="h-9 w-12 cursor-pointer rounded bg-transparent" /></label>
              <label className="flex items-center justify-between gap-2 text-xs text-ivory-50"><span>Photo border</span><input type="color" value={options.borderColor} onChange={(event) => updateOptions({ borderColor: event.target.value })} aria-label="Photo border color" className="h-9 w-12 cursor-pointer rounded bg-transparent" /></label>
              <label className="flex items-center justify-between gap-2 text-xs text-ivory-50"><span>Text</span><input type="color" value={options.textColor} onChange={(event) => updateOptions({ textColor: event.target.value })} aria-label="Text color" className="h-9 w-12 cursor-pointer rounded bg-transparent" /></label>
            </div>

            <label className="block space-y-1.5 text-xs text-ivory-50">
              <span className="flex justify-between"><span>Frame spacing</span><span className="text-lavender-300">{options.frameSpacing}px</span></span>
              <input type="range" min="4" max="48" value={options.frameSpacing} onChange={(event) => updateOptions({ frameSpacing: Number(event.target.value) })} aria-label="Frame spacing" className="w-full accent-[#D6B56D]" />
            </label>
            <label className="block space-y-1.5 text-xs text-ivory-50">
              <span className="flex justify-between"><span>Border width</span><span className="text-lavender-300">{options.borderWidth}px</span></span>
              <input type="range" min="0" max="36" value={options.borderWidth} onChange={(event) => updateOptions({ borderWidth: Number(event.target.value) })} aria-label="Border width" className="w-full accent-[#D6B56D]" />
            </label>
            <label className="block space-y-1.5 text-xs text-ivory-50">
              <span className="flex justify-between"><span>Corner radius</span><span className="text-lavender-300">{options.cornerRadius}px</span></span>
              <input type="range" min="0" max="48" value={options.cornerRadius} onChange={(event) => updateOptions({ cornerRadius: Number(event.target.value) })} aria-label="Corner radius" className="w-full accent-[#D6B56D]" />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs text-lavender-300"><span>Typography</span><select value={options.fontFamily} onChange={(event) => updateOptions({ fontFamily: event.target.value as StripOptions['fontFamily'] })} className="min-h-10 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-2 text-sm text-ivory-50"><option value="Georgia">Serif</option><option value="Arial">Clean</option><option value="Trebuchet MS">Rounded</option><option value="cursive">Handwritten</option></select></label>
              <label className="space-y-1.5 text-xs text-lavender-300"><span>Text alignment</span><select value={options.textAlign} onChange={(event) => updateOptions({ textAlign: event.target.value as StripOptions['textAlign'] })} className="min-h-10 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-2 text-sm text-ivory-50"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs text-lavender-300"><span>Paper finish</span><select value={options.texture} onChange={(event) => updateOptions({ texture: event.target.value as StripOptions['texture'] })} className="min-h-10 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-2 text-sm text-ivory-50"><option value="none">Template finish</option><option value="paper">Soft paper grain</option><option value="film">Analog film</option></select></label>
              <label className="flex min-h-10 items-center gap-2 self-end text-xs text-ivory-50"><input type="checkbox" checked={options.flowers} onChange={(event) => updateOptions({ flowers: event.target.checked })} className="accent-[#D6B56D]" /> Flower accents</label>
            </div>

            <label className="flex min-h-10 items-center gap-2 text-xs text-ivory-50">
              <input type="checkbox" checked={options.transparentBackground} onChange={(event) => updateOptions({ transparentBackground: event.target.checked })} disabled={exportType !== 'png'} className="accent-[#D6B56D]" />
              Transparent background <span className="text-lavender-300">(PNG only)</span>
            </label>

            <div className="space-y-3 border-t border-gold-400/15 pt-4">
              <div>
                <h4 className="text-sm font-semibold text-ivory-50">Stickers & little details</h4>
                <p className="mt-1 text-[11px] leading-5 text-lavender-300">Drag a sticker on the preview to place it; select it to resize, rotate, layer, or remove.</p>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {STICKERS.map((sticker) => (
                  <button key={sticker.id} type="button" onClick={() => addSticker(sticker.id)} title={`${sticker.name} · ${sticker.category}`} aria-label={`Add ${sticker.name} sticker`} className="grid min-h-11 place-items-center rounded-lg border border-gold-400/15 bg-plum-900/70 text-xl transition hover:border-gold-400/60 hover:bg-emerald-800/35">
                    <span style={{ color: sticker.color }}>{sticker.symbol}</span>
                  </button>
                ))}
              </div>
              {selectedDecoration && (() => {
                const sticker = STICKERS.find((item) => item.id === selectedDecoration.stickerId)
                return (
                  <div className="space-y-3 rounded-xl border border-gold-400/20 bg-plum-900/70 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs text-ivory-50">{sticker?.name ?? 'Decoration'}</span>
                      <button type="button" onClick={() => {
                        updateOptions({ decorations: options.decorations.filter((item) => item.id !== selectedDecoration.id) })
                        setSelectedDecorationId(null)
                      }} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-xs text-pink-100 hover:bg-pink-100/10"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                    </div>
                    <label className="block space-y-1 text-[11px] text-lavender-300"><span className="flex justify-between"><span>Size</span><span>{selectedDecoration.size}%</span></span><input type="range" min="4" max="18" value={selectedDecoration.size} onChange={(event) => updateDecoration(selectedDecoration.id, { size: Number(event.target.value) })} aria-label="Sticker size" className="w-full accent-[#D6B56D]" /></label>
                    <label className="block space-y-1 text-[11px] text-lavender-300"><span className="flex justify-between"><span>Rotation</span><span>{selectedDecoration.rotation}°</span></span><input type="range" min="-180" max="180" value={selectedDecoration.rotation} onChange={(event) => updateDecoration(selectedDecoration.id, { rotation: Number(event.target.value) })} aria-label="Sticker rotation" className="w-full accent-[#D6B56D]" /></label>
                    <div className="grid grid-cols-[1fr_auto] items-center gap-3">
                      <label className="flex items-center justify-between gap-2 text-xs text-ivory-50"><span>Sticker color</span><input type="color" value={selectedDecoration.color} onChange={(event) => updateDecoration(selectedDecoration.id, { color: event.target.value })} aria-label="Sticker color" className="h-8 w-10 cursor-pointer rounded bg-transparent" /></label>
                      <div className="flex gap-1">
                        <button type="button" onClick={() => updateDecoration(selectedDecoration.id, { layer: 'under-text' })} aria-pressed={selectedDecoration.layer === 'under-text'} aria-label="Layer sticker below text" className={`grid h-9 w-9 place-items-center rounded-lg border ${selectedDecoration.layer === 'under-text' ? 'border-gold-400 text-gold-400' : 'border-gold-400/20 text-lavender-300'}`}><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" onClick={() => updateDecoration(selectedDecoration.id, { layer: 'over-text' })} aria-pressed={selectedDecoration.layer === 'over-text'} aria-label="Layer sticker above text" className={`grid h-9 w-9 place-items-center rounded-lg border ${selectedDecoration.layer === 'over-text' ? 'border-gold-400 text-gold-400' : 'border-gold-400/20 text-lavender-300'}`}><ArrowUp className="h-4 w-4" /></button>
                      </div>
                    </div>
                    <div className="flex justify-center gap-1">
                      <button type="button" onClick={() => updateDecoration(selectedDecoration.id, { x: Math.max(2, selectedDecoration.x - 1) })} aria-label="Move sticker left" className="grid h-8 w-8 place-items-center rounded-full text-lavender-300 hover:bg-emerald-800"><ArrowLeft className="h-4 w-4" /></button>
                      <button type="button" onClick={() => updateDecoration(selectedDecoration.id, { y: Math.max(2, selectedDecoration.y - 1) })} aria-label="Move sticker up" className="grid h-8 w-8 place-items-center rounded-full text-lavender-300 hover:bg-emerald-800"><ArrowUp className="h-4 w-4" /></button>
                      <button type="button" onClick={() => updateDecoration(selectedDecoration.id, { y: Math.min(98, selectedDecoration.y + 1) })} aria-label="Move sticker down" className="grid h-8 w-8 place-items-center rounded-full text-lavender-300 hover:bg-emerald-800"><ArrowDown className="h-4 w-4" /></button>
                      <button type="button" onClick={() => updateDecoration(selectedDecoration.id, { x: Math.min(98, selectedDecoration.x + 1) })} aria-label="Move sticker right" className="grid h-8 w-8 place-items-center rounded-full text-lavender-300 hover:bg-emerald-800"><ArrowRight className="h-4 w-4" /></button>
                    </div>
                  </div>
                )
              })()}
            </div>

            <div className="space-y-3 border-t border-gold-400/15 pt-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-lavender-300">Download format</span>
                <select value={exportType} onChange={(event) => setExportType(event.target.value as ExportType)} className="min-h-10 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50">
                  <option value="png">PNG · lossless</option><option value="jpeg">JPEG · smaller file</option>
                </select>
              </label>
              {error && <p role="alert" className="rounded-lg border border-pink-100/30 bg-plum-900 px-3 py-2 text-xs text-pink-100">{error}</p>}
              <button type="button" disabled={!selectedPhotos.length || !ready || exporting} onClick={download} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold-400 px-4 font-semibold text-purple-800 transition hover:bg-[#e8d4a2] disabled:cursor-not-allowed disabled:opacity-40">
                <Download className="h-4 w-4" />{exporting ? 'Preparing high-resolution print…' : `Download ${exportType.toUpperCase()}`}
              </button>
              <p className="text-center text-[11px] leading-5 text-lavender-300">High-resolution 2400px composition · photos stay on this device</p>
            </div>
          </section>
        </aside>
      </div>
    </section>
  )
}
