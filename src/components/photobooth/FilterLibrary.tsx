'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Heart, RotateCcw, Search, Sparkles } from 'lucide-react'
import {
  ADVANCED_FILTERS,
  FILTERS,
  ORIGINAL_FILTER_ID,
  createFilterProcessor,
  createFilterSample,
} from '@/lib/photobooth/filters'
import type { FilterCategory, FilterPreset, PhotoAdjustments } from '@/lib/photobooth/filters'
import { getPhotoEffectsCatalog } from '@/lib/photobooth/effects-api'

type FilterLibraryProps = {
  selectedFilterId: string
  intensity: number
  adjustments: PhotoAdjustments
  favorites: string[]
  recentFilters: string[]
  activeCategory: FilterCategory | 'All' | 'Favorites' | 'Recent'
  search: string
  onSelect: (filterId: string) => void
  onIntensityChange: (value: number) => void
  onToggleFavorite: (filterId: string) => void
  onCategoryChange: (category: FilterCategory | 'All' | 'Favorites' | 'Recent') => void
  onSearchChange: (value: string) => void
  onReset: () => void
  advancedProcessingConsent: boolean
  onAdvancedProcessingConsentChange: (consent: boolean) => void
  cameraActive: boolean
  cameraBusy: boolean
  cameraError: string
  cameraVideo: HTMLVideoElement | null
  mirrorPreview: boolean
  onStartCamera: () => void
}

const sample = createFilterSample()
const FILTERS_PER_PAGE = 9
const EXPENSIVE_EFFECTS = new Set(['fisheye', 'kaleidoscope', 'sketch', 'cartoon', 'chromatic', 'glitch', 'vhs'])
type FilterProcessorRef = { current: ReturnType<typeof createFilterProcessor> | null }

export function FilterThumbnail({
  filterId,
  processorRef,
  className = '',
}: {
  filterId: string
  processorRef: FilterProcessorRef
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let disposed = false
    const image = new Image()
    image.onload = () => {
      if (disposed || !ref.current) return
      if (!processorRef.current) processorRef.current = createFilterProcessor()
      processorRef.current.render(image, ref.current, filterId, 1, 112, 63)
    }
    image.src = sample
    return () => { disposed = true }
  }, [filterId, processorRef])

  return <canvas ref={ref} aria-hidden="true" className={`aspect-video w-full rounded-md bg-[#382842] ${className}`} />
}

function LiveFilterThumbnail({
  filterId,
  registerCanvas,
}: {
  filterId: string
  registerCanvas: (filterId: string, canvas: HTMLCanvasElement | null) => void
}) {
  const ref = useCallback(
    (canvas: HTMLCanvasElement | null) => registerCanvas(filterId, canvas),
    [filterId, registerCanvas],
  )

  return <canvas ref={ref} aria-hidden="true" className="h-full w-full bg-[#382842] object-cover" />
}

export function FilterLibrary({
  selectedFilterId,
  intensity,
  adjustments,
  favorites,
  recentFilters,
  activeCategory,
  search,
  onSelect,
  onIntensityChange,
  onToggleFavorite,
  onCategoryChange,
  onSearchChange,
  onReset,
  advancedProcessingConsent,
  onAdvancedProcessingConsentChange,
  cameraActive,
  cameraBusy,
  cameraError,
  cameraVideo,
  mirrorPreview,
  onStartCamera,
}: FilterLibraryProps) {
  const [viewMode, setViewMode] = useState<'single' | 'grid'>('single')
  const [gridPage, setGridPage] = useState(0)
  const [cameraFrameReady, setCameraFrameReady] = useState(false)
  const [catalogReload, setCatalogReload] = useState(0)
  const [advancedFilters, setAdvancedFilters] = useState<readonly FilterPreset[]>(ADVANCED_FILTERS)
  const filterProcessorRef = useRef<ReturnType<typeof createFilterProcessor> | null>(null)
  const singlePreviewRef = useRef<HTMLCanvasElement>(null)
  const livePreviewRefs = useRef(new Map<string, HTMLCanvasElement>())
  const filterCatalog = useMemo(() => [...FILTERS, ...advancedFilters], [advancedFilters])
  const filterCategories = useMemo(
    () => [...new Set(filterCatalog.map((filter) => filter.category))],
    [filterCatalog],
  )
  const registerLivePreview = useCallback((filterId: string, canvas: HTMLCanvasElement | null) => {
    if (canvas) livePreviewRefs.current.set(filterId, canvas)
    else livePreviewRefs.current.delete(filterId)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void getPhotoEffectsCatalog(controller.signal)
      .then((catalog) => {
        const capabilities = new Map(
          [...catalog.effects, ...catalog.unavailableEffects].map((effect) => [effect.id, effect]),
        )
        setAdvancedFilters(ADVANCED_FILTERS.map((filter) => {
          const capability = capabilities.get(filter.id)
          return capability
            ? {
                ...filter,
                description: capability.description,
                available: capability.available,
                unavailableReason: capability.available
                  ? undefined
                  : capability.unavailableReason ?? 'The Python service reports this effect is unavailable.',
              }
            : {
                ...filter,
                available: false,
                unavailableReason: 'This effect is not reported by the Python effects service.',
              }
        }))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const reason = error instanceof Error ? error.message : 'The Python effects service could not be reached.'
        setAdvancedFilters(ADVANCED_FILTERS.map((filter) => ({
          ...filter,
          available: false,
          unavailableReason: `${reason} Start the Python effects service, then retry the availability check.`,
        })))
      })
    return () => controller.abort()
  }, [catalogReload])

  const query = search.trim().toLocaleLowerCase()
  const orderedResults = useMemo(() => {
    const results = filterCatalog.filter((filter) => {
      if (activeCategory === 'Favorites' && !favorites.includes(filter.id)) return false
      if (activeCategory === 'Recent' && !recentFilters.includes(filter.id)) return false
      if (activeCategory !== 'All' && activeCategory !== 'Favorites' && activeCategory !== 'Recent' && filter.category !== activeCategory) return false
      return !query || filter.name.toLocaleLowerCase().includes(query) || filter.category.toLocaleLowerCase().includes(query)
    })
    return activeCategory === 'Recent'
      ? results.sort((a, b) => recentFilters.indexOf(a.id) - recentFilters.indexOf(b.id))
      : results
  }, [activeCategory, favorites, filterCatalog, query, recentFilters])
  useEffect(() => {
    setGridPage(0)
  }, [activeCategory, query])

  const showGrid = () => {
    const selectedIndex = orderedResults.findIndex((filter) => filter.id === selectedFilterId)
    setGridPage(selectedIndex < 0 ? 0 : Math.floor(selectedIndex / FILTERS_PER_PAGE))
    setViewMode('grid')
    if (!cameraActive && !cameraBusy) onStartCamera()
  }

  const pageCount = Math.max(1, Math.ceil(orderedResults.length / FILTERS_PER_PAGE))
  const currentPage = Math.min(gridPage, pageCount - 1)
  const filterPage = useMemo(
    () => Array.from({ length: FILTERS_PER_PAGE }, (_, index) =>
      orderedResults[currentPage * FILTERS_PER_PAGE + index] ?? null,
    ),
    [currentPage, orderedResults],
  )
  const visibleFilters = useMemo(() => filterPage.filter((filter) => filter !== null), [filterPage])
  const liveFilters = viewMode === 'grid' ? visibleFilters : null
  const livePreviewFilterId = viewMode === 'single' ? selectedFilterId : null
  const selectedFilter = filterCatalog.find((filter) => filter.id === selectedFilterId)
  const selectedFilterName = selectedFilter?.name ?? 'Original'

  useEffect(() => {
    if (!cameraActive || !cameraVideo || (viewMode === 'grid' && !liveFilters?.length)) {
      setCameraFrameReady(false)
      return
    }

    const frame = document.createElement('canvas')
    const processor = filterProcessorRef.current ?? (filterProcessorRef.current = createFilterProcessor())
    let animationFrame = 0
    let lastDraw = 0
    let hasRenderedFrame = false
    const frameInterval = 1000 / 30

    const draw = (timestamp: number) => {
      const { videoWidth, videoHeight, readyState } = cameraVideo
      if (
        timestamp - lastDraw >= frameInterval &&
        readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        videoWidth > 0 &&
        videoHeight > 0
      ) {
        const width = Math.min(viewMode === 'grid' ? 240 : 480, videoWidth)
        const height = Math.max(1, Math.round(width * videoHeight / videoWidth))
        if (frame.width !== width || frame.height !== height) {
          frame.width = width
          frame.height = height
        }

        const context = frame.getContext('2d')
        if (context) {
          context.save()
          if (mirrorPreview) {
            context.translate(width, 0)
            context.scale(-1, 1)
          }
          context.drawImage(cameraVideo, 0, 0, width, height)
          context.restore()

          if (viewMode === 'single' && singlePreviewRef.current) {
            processor.render(
              frame,
              singlePreviewRef.current,
              livePreviewFilterId ?? ORIGINAL_FILTER_ID,
              intensity / 100,
              320,
              41,
              adjustments,
            )
          } else if (liveFilters) {
            for (const filter of liveFilters) {
              if (filter.processingType === 'advanced') continue
              const target = livePreviewRefs.current.get(filter.id)
              if (target) {
                const maxDimension = filter.effect && EXPENSIVE_EFFECTS.has(filter.effect) ? 64 : 88
                processor.render(frame, target, filter.id, 1, maxDimension, 41)
              }
            }
          }

          if (!hasRenderedFrame) {
            hasRenderedFrame = true
            setCameraFrameReady(true)
          }
          lastDraw = timestamp
        }
      }
      animationFrame = window.requestAnimationFrame(draw)
    }

    animationFrame = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(animationFrame)
  }, [adjustments, cameraActive, cameraVideo, intensity, liveFilters, livePreviewFilterId, mirrorPreview, viewMode])

  return (
    <section aria-labelledby="filters-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="filters-heading" className="font-serif text-2xl">Find your light</h2>
          <p className="mt-1 text-xs text-lavender-300">
            {FILTERS.length} live looks · {advancedFilters.length} advanced · selected: {selectedFilterName}
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/30 px-4 text-xs text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>

      <div role="group" aria-label="Filter selection layout" className="flex rounded-xl border border-gold-400/20 bg-plum-900/60 p-1">
        <button
          type="button"
          onClick={() => setViewMode('single')}
          aria-pressed={viewMode === 'single'}
          className={`min-h-11 flex-1 rounded-lg px-3 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
            viewMode === 'single' ? 'bg-gold-400 text-purple-800' : 'text-lavender-300 hover:text-ivory-50'
          }`}
        >
          Select one
        </button>
        <button
          type="button"
          onClick={showGrid}
          aria-pressed={viewMode === 'grid'}
          className={`min-h-11 flex-1 rounded-lg px-3 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
            viewMode === 'grid' ? 'bg-gold-400 text-purple-800' : 'text-lavender-300 hover:text-ivory-50'
          }`}
        >
          3 × 3 live grid
        </button>
      </div>

      {viewMode === 'single' && (
        cameraActive ? (
          <div className="grid gap-3 rounded-xl border border-gold-400/20 bg-plum-900/45 p-2 sm:grid-cols-[minmax(0,1.3fr)_minmax(10rem,.7fr)] sm:items-center">
            <div className="relative aspect-video overflow-hidden rounded-lg bg-[#382842]">
              {cameraFrameReady ? (
                <canvas ref={singlePreviewRef} aria-hidden="true" className="h-full w-full bg-[#382842] object-cover" />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-xs text-lavender-300">Waiting for the camera preview…</span>
              )}
            </div>
            <div className="px-2 pb-2 sm:pb-0">
              <p className="text-xs text-lavender-300">
                {selectedFilter?.processingType === 'advanced' ? 'After-capture processing' : 'Live single-filter preview'}
              </p>
              <p className="mt-1 font-serif text-xl text-ivory-50">{selectedFilterName}</p>
              <p className="mt-1 text-xs text-lavender-300">
                {selectedFilter?.processingType === 'advanced'
                  ? selectedFilter.available
                    ? selectedFilter.description
                    : selectedFilter.unavailableReason
                  : 'Select another look below to compare it on your camera.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-400/20 bg-plum-900/45 px-4 py-3">
            <div>
              <p className="text-sm text-ivory-50">Preview {selectedFilterName} on your camera</p>
              {cameraError && <p role="alert" className="mt-1 text-xs text-pink-100">{cameraError}</p>}
            </div>
            <button
              type="button"
              onClick={onStartCamera}
              disabled={cameraBusy}
              className="min-h-10 rounded-full bg-gold-400 px-4 text-xs font-semibold text-purple-800 transition hover:bg-[#e8d4a2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ivory-50 disabled:cursor-wait disabled:opacity-60"
            >
              {cameraBusy ? 'Starting…' : cameraError ? 'Try camera again' : 'Start camera'}
            </button>
          </div>
        )
      )}

      <label className="flex min-h-11 items-center gap-3 rounded-xl border border-gold-400/20 bg-plum-900/70 px-3 focus-within:border-gold-400/70">
        <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-gold-400" />
        <span className="sr-only">Search filters</span>
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search a filter or mood"
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ivory-50 outline-none placeholder:text-lavender-300/70"
        />
      </label>

      <div role="group" aria-label="Filter categories" className="flex flex-wrap gap-2">
        {(['All', ...filterCategories, 'Favorites', 'Recent'] as const).map((category) => {
          const count = category === 'Favorites'
            ? favorites.length
            : category === 'Recent'
              ? recentFilters.length
              : category === 'All' ? filterCatalog.length : filterCatalog.filter((item) => item.category === category).length
          return (
            <button
              key={category}
              type="button"
              onClick={() => onCategoryChange(category)}
              aria-pressed={activeCategory === category}
              className={`min-h-11 shrink-0 rounded-full border px-4 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
                activeCategory === category
                  ? 'border-gold-400 bg-gold-400 text-purple-800'
                  : 'border-gold-400/25 bg-emerald-800/20 text-lavender-300 hover:border-gold-400/60 hover:text-ivory-50'
              }`}
            >
              {category}{category !== 'All' && <span className="ml-1 opacity-70">{count}</span>}
            </button>
          )
        })}
      </div>

      {activeCategory === 'Advanced' && (
        <div className="space-y-1 rounded-xl border border-gold-400/20 bg-plum-900/50 px-4 py-3">
          <p className="text-sm text-ivory-50">Advanced effects are applied after capture, never to the live camera.</p>
          <label className="flex min-h-11 items-center gap-3 py-2 text-xs text-lavender-300">
            <input
              type="checkbox"
              checked={advancedProcessingConsent}
              onChange={(event) => onAdvancedProcessingConsentChange(event.currentTarget.checked)}
              className="h-4 w-4 accent-[#D6B56D]"
            />
            <span>
              I agree to send selected photos to the configured processing service for advanced effects.
              Standard browser filters stay on this device.
            </span>
          </label>
          {advancedFilters.map((filter) => (
            <p key={filter.id} className="text-xs text-lavender-300">
              {filter.name}: {filter.available ? 'Ready' : `Unavailable — ${filter.unavailableReason}`}
            </p>
          ))}
          {advancedFilters.some((filter) => !filter.available) && (
            <button
              type="button"
              onClick={() => setCatalogReload((current) => current + 1)}
              className="mt-2 min-h-10 rounded-full border border-gold-400/30 px-4 text-xs text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
            >
              Retry availability check
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => onSelect(ORIGINAL_FILTER_ID)}
        aria-pressed={selectedFilterId === ORIGINAL_FILTER_ID}
        className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-4 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
          selectedFilterId === ORIGINAL_FILTER_ID
            ? 'border-gold-400 bg-gold-400/10 text-ivory-50'
            : 'border-gold-400/20 bg-plum-900/50 text-lavender-300 hover:border-gold-400/60 hover:text-ivory-50'
        }`}
      >
        <span>Original photo</span><span className="text-xs">No effect</span>
      </button>

      <div className="flex items-center gap-3 rounded-xl border border-gold-400/20 bg-emerald-800/15 px-4 py-3">
        <Sparkles aria-hidden="true" className="h-4 w-4 shrink-0 text-gold-400" />
        <label htmlFor="filter-intensity" className="shrink-0 text-sm text-ivory-50">Intensity</label>
        <input
          id="filter-intensity"
          type="range"
          min="0"
          max="100"
          value={selectedFilterId === ORIGINAL_FILTER_ID ? 0 : intensity}
          onChange={(event) => onIntensityChange(Number(event.target.value))}
          className="h-2 min-w-0 flex-1 cursor-pointer accent-[#D6B56D]"
          aria-label="Filter intensity"
          disabled={selectedFilterId === ORIGINAL_FILTER_ID}
        />
        <output htmlFor="filter-intensity" className="w-10 text-right text-xs tabular-nums text-lavender-300">
          {selectedFilterId === ORIGINAL_FILTER_ID ? 0 : intensity}%
        </output>
      </div>

      {viewMode === 'grid' && !cameraActive && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-400/20 bg-plum-900/50 px-4 py-3">
          <div>
            <p className="text-sm text-ivory-50">Turn on your camera to compare these looks live.</p>
            {cameraError && <p role="alert" className="mt-1 text-xs text-pink-100">{cameraError}</p>}
          </div>
          <button
            type="button"
            onClick={onStartCamera}
            disabled={cameraBusy}
            className="min-h-10 rounded-full bg-gold-400 px-4 text-xs font-semibold text-purple-800 transition hover:bg-[#e8d4a2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ivory-50 disabled:cursor-wait disabled:opacity-60"
          >
            {cameraBusy ? 'Starting camera…' : cameraError ? 'Try camera again' : 'Start camera'}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-xs text-lavender-300">
          {orderedResults.length
            ? `Showing ${currentPage * FILTERS_PER_PAGE + 1}–${Math.min((currentPage + 1) * FILTERS_PER_PAGE, orderedResults.length)} of ${orderedResults.length} looks · page ${currentPage + 1} of ${pageCount}`
            : query ? 'No filters match that search.' : 'No filters to show in this category.'}
        </p>
        {pageCount > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGridPage((page) => Math.max(0, page - 1))}
              disabled={currentPage === 0}
              aria-label="Previous effects page"
              className="grid h-10 w-10 place-items-center rounded-full border border-gold-400/25 text-ivory-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
            >
              <ChevronLeft aria-hidden="true" size={18} />
            </button>
            <span className="min-w-16 text-center text-xs tabular-nums text-lavender-300">{currentPage + 1} / {pageCount}</span>
            <button
              type="button"
              onClick={() => setGridPage((page) => Math.min(pageCount - 1, page + 1))}
              disabled={currentPage >= pageCount - 1}
              aria-label="Next effects page"
              className="grid h-10 w-10 place-items-center rounded-full border border-gold-400/25 text-ivory-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
            >
              <ChevronRight aria-hidden="true" size={18} />
            </button>
          </div>
        )}
      </div>

      {orderedResults.length > 0 && (
        <div
          role="group"
          aria-label={`Photo filter grid, page ${currentPage + 1} of ${pageCount}`}
          className="mx-auto grid w-full max-w-3xl grid-cols-3 grid-rows-3 gap-2 sm:gap-3"
        >
          {Array.from({ length: FILTERS_PER_PAGE }, (_, index) => filterPage[index] ?? null).map((filter, index) => {
            if (!filter) {
              return <div key={`empty-${index}`} aria-hidden="true" className="aspect-video rounded-xl border border-gold-400/10 bg-plum-900/20" />
            }
            const selected = selectedFilterId === filter.id
            const favorite = favorites.includes(filter.id)
            const advanced = filter.processingType === 'advanced'
            const unavailable = advanced && filter.available === false
            const consentRequired = advanced && !advancedProcessingConsent
            const showLivePreview = !advanced && viewMode === 'grid' && cameraActive && cameraFrameReady
            return (
              <div
                key={filter.id}
                title={unavailable ? filter.unavailableReason : undefined}
                className={`relative min-w-0 overflow-hidden rounded-xl border-2 transition ${
                  selected ? 'border-gold-400 bg-gold-400/10' : unavailable ? 'border-gold-400/10 bg-plum-900/30' : 'border-gold-400/15 bg-plum-900/45 hover:border-gold-400/65'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(filter.id)}
                  disabled={unavailable || consentRequired}
                  aria-label={unavailable
                    ? `${filter.name} unavailable: ${filter.unavailableReason ?? 'The Python effect is unavailable.'}`
                    : `Select ${filter.name} filter${advanced ? ', applied after capture' : ''}${consentRequired ? ', consent required first' : ''}`}
                  aria-pressed={selected}
                  className="relative block aspect-video w-full overflow-hidden rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 disabled:cursor-not-allowed"
                >
                  {advanced ? (
                    <span className="absolute inset-0 grid place-items-center bg-plum-950/45 px-2 text-center">
                      <span className="flex flex-col items-center gap-1">
                        <Sparkles aria-hidden="true" className="h-5 w-5 text-gold-300" />
                        <span className="text-[10px] font-medium text-ivory-50 sm:text-xs">
                          {unavailable ? 'Unavailable' : consentRequired ? 'Consent required' : 'After capture'}
                        </span>
                      </span>
                    </span>
                  ) : showLivePreview ? (
                    <LiveFilterThumbnail
                      filterId={filter.id}
                      registerCanvas={registerLivePreview}
                    />
                  ) : (
                    <FilterThumbnail filterId={filter.id} processorRef={filterProcessorRef} />
                  )}
                  <span className="absolute inset-x-0 bottom-0 truncate bg-plum-950/85 px-1.5 py-1 text-left text-[10px] font-medium leading-tight text-ivory-50 sm:text-xs">
                    {filter.name}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(filter.id)}
                  aria-label={`${favorite ? 'Remove' : 'Add'} ${filter.name} ${favorite ? 'from' : 'to'} favorites`}
                  aria-pressed={favorite}
                  className={`absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-plum-950/85 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
                    favorite ? 'text-pink-200' : 'text-ivory-50 hover:text-pink-200'
                  }`}
                >
                  <Heart className="h-4 w-4" fill={favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {viewMode === 'grid' && cameraActive && (
        <p aria-live="polite" className="text-center text-xs text-lavender-300">
          {cameraFrameReady ? 'Live comparison uses your active camera stream.' : 'Waiting for the camera preview…'}
        </p>
      )}
    </section>
  )
}
