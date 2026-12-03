'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Heart, RotateCcw, Search, Sparkles } from 'lucide-react'
import {
  FILTERS,
  FILTER_CATEGORIES,
  FILTER_CATEGORY_OPTIONS,
  ORIGINAL_FILTER_ID,
  createFilterProcessor,
  createFilterSample,
} from '@/lib/photobooth/filters'
import type { FilterCategory, FilterCategoryOption, FilterPreset, PhotoAdjustments } from '@/lib/photobooth/filters'

type FilterLibraryProps = {
  selectedFilterId: string
  intensity: number
  adjustments: PhotoAdjustments
  favorites: string[]
  recentFilters: string[]
  activeCategory?: FilterCategory | 'All' | 'Favorites' | 'Recent'
  search: string
  onSelect: (filterId: string) => void
  onIntensityChange: (value: number) => void
  onToggleFavorite: (filterId: string) => void
  onCategoryChange?: (category: FilterCategoryOption) => void
  onSearchChange: (value: string) => void
  onReset: () => void
  cameraActive: boolean
  cameraBusy: boolean
  cameraError: string
  cameraVideo: HTMLVideoElement | null
  mirrorPreview: boolean
  onStartCamera: () => void
}

type FilterEntry = Pick<FilterPreset, 'id' | 'name' | 'category'>
type FilterProcessorRef = { current: ReturnType<typeof createFilterProcessor> | null }

type LocalFilterCategory = Exclude<FilterCategory, 'Advanced'>

const sample = createFilterSample()
const ORIGINAL_ENTRY: FilterEntry = {
  id: ORIGINAL_FILTER_ID,
  name: 'Original',
  category: 'Classic',
}
const AVAILABLE_FILTER_IDS = new Set([ORIGINAL_FILTER_ID, ...FILTERS.map((filter) => filter.id)])
const EXPENSIVE_EFFECTS = new Set([
  'fisheye',
  'kaleidoscope',
  'sketch',
  'cartoon',
  'chromatic',
  'glitch',
  'vhs',
])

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
  const [nearViewport, setNearViewport] = useState(false)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    if (!('IntersectionObserver' in window)) {
      setNearViewport(true)
      return
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setNearViewport(true)
      observer.disconnect()
    }, { rootMargin: '180px' })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!nearViewport) return
    let disposed = false
    const image = new Image()
    image.onload = () => {
      if (disposed || !ref.current) return
      if (!processorRef.current) processorRef.current = createFilterProcessor()
      processorRef.current.render(image, ref.current, filterId, 1, 112, 63)
    }
    image.src = sample
    return () => { disposed = true }
  }, [filterId, nearViewport, processorRef])

  return <canvas ref={ref} aria-hidden="true" className={`aspect-video w-full rounded-md bg-[#382842] ${className}`} />
}

function LiveFilterThumbnail({
  filterId,
  registerCanvas,
}: {
  filterId: string
  registerCanvas: (canvas: HTMLCanvasElement, observe: boolean) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    registerCanvas(canvas, true)
    return () => registerCanvas(canvas, false)
  }, [registerCanvas])

  return (
    <canvas
      ref={ref}
      data-filter-id={filterId}
      aria-hidden="true"
      className="h-full w-full bg-[#382842] object-cover"
    />
  )
}

function FilterOptionCard({
  filter,
  selected,
  favorite,
  preview,
  onSelect,
  onToggleFavorite,
  selectId,
  cardId,
  className = '',
}: {
  filter: FilterEntry
  selected: boolean
  favorite: boolean
  preview: ReactNode
  onSelect: (filterId: string) => void
  onToggleFavorite: (filterId: string) => void
  selectId: string
  cardId: string
  className?: string
}) {
  return (
    <article
      id={cardId}
      className={`relative min-w-0 overflow-hidden rounded-xl border bg-plum-900/80 transition-colors ${
        selected
          ? 'border-gold-400 bg-gold-400/10'
          : 'border-gold-400/20 hover:border-gold-400/60'
      } ${className}`}
    >
      <button
        id={selectId}
        type="button"
        onClick={() => onSelect(filter.id)}
        aria-label={`Select ${filter.name} filter`}
        aria-pressed={selected}
        className="block w-full text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-gold-400"
      >
        <span className="relative block aspect-video overflow-hidden rounded-t-[inherit] bg-[#382842]">
          {preview}
        </span>
        <span className="block min-h-9 truncate py-2 pl-2 pr-11 text-xs font-medium text-ivory-50">
          {filter.name}
        </span>
      </button>
      <button
        type="button"
        data-filter-favorite
        onClick={() => onToggleFavorite(filter.id)}
        aria-label={`${favorite ? 'Remove' : 'Add'} ${filter.name} ${favorite ? 'from' : 'to'} favorites`}
        aria-pressed={favorite}
        className={`absolute bottom-0 right-0 grid h-10 w-10 place-items-center rounded-tl-lg bg-plum-950 text-pink-100 transition-colors hover:text-pink-200 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
          favorite ? 'text-pink-200' : ''
        }`}
      >
        <Heart className="h-4 w-4" fill={favorite ? 'currentColor' : 'none'} />
      </button>
    </article>
  )
}

export function FilterLibrary({
  selectedFilterId,
  intensity,
  adjustments,
  favorites,
  recentFilters,
  activeCategory: activeCategoryProp,
  search,
  onSelect,
  onIntensityChange,
  onToggleFavorite,
  onCategoryChange,
  onSearchChange,
  onReset,
  cameraActive,
  cameraBusy,
  cameraError,
  cameraVideo,
  mirrorPreview,
  onStartCamera,
}: FilterLibraryProps) {
  const [visiblePreviewCanvases, setVisiblePreviewCanvases] = useState<Set<HTMLCanvasElement>>(new Set())
  const [showAllFilters, setShowAllFilters] = useState(false)
  const [uncontrolledCategory, setUncontrolledCategory] = useState<FilterCategoryOption>('All')
  const processorRef = useRef<ReturnType<typeof createFilterProcessor> | null>(null)
  const frameCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const carouselRef = useRef<HTMLDivElement>(null)
  const livePreviewRefs = useRef(new Set<HTMLCanvasElement>())
  const carouselObserverRef = useRef<IntersectionObserver | null>(null)
  const catalogObserverRef = useRef<IntersectionObserver | null>(null)
  const reducedMotion = useReducedMotion()
  const activeCategory = activeCategoryProp && FILTER_CATEGORY_OPTIONS.includes(activeCategoryProp as FilterCategoryOption)
    ? activeCategoryProp as FilterCategoryOption
    : uncontrolledCategory
  const query = search.trim().toLocaleLowerCase()
  const updateCategory = useCallback((category: FilterCategoryOption) => {
    setUncontrolledCategory(category)
    onCategoryChange?.(category)
  }, [onCategoryChange])

  const matchingEntries = useMemo(() => {
    const catalog: FilterEntry[] = [ORIGINAL_ENTRY, ...FILTERS]
    return catalog.filter((filter) => {
      if (activeCategory === 'Favorites' && !favorites.includes(filter.id)) return false
      if (activeCategory === 'Recent' && !recentFilters.includes(filter.id)) return false
      if (
        activeCategory !== 'All' &&
        activeCategory !== 'Favorites' &&
        activeCategory !== 'Recent' &&
        filter.category !== activeCategory
      ) return false
      return !query ||
        filter.name.toLocaleLowerCase().includes(query) ||
        filter.category.toLocaleLowerCase().includes(query)
    })
  }, [activeCategory, favorites, query, recentFilters])

  const orderedResults = useMemo(
    () => activeCategory === 'Recent'
      ? [...matchingEntries].sort((a, b) => recentFilters.indexOf(a.id) - recentFilters.indexOf(b.id))
      : matchingEntries,
    [activeCategory, matchingEntries, recentFilters],
  )
  const carouselEntries = useMemo(
    () => [ORIGINAL_ENTRY, ...orderedResults.filter((filter) => filter.id !== ORIGINAL_FILTER_ID)],
    [orderedResults],
  )
  const hasSupportedSelectedFilter = AVAILABLE_FILTER_IDS.has(selectedFilterId)
  const selectedFilterName = selectedFilterId === ORIGINAL_FILTER_ID
    ? 'Original'
    : FILTERS.find((filter) => filter.id === selectedFilterId)?.name ?? 'Saved effect'
  const selectedCarouselIndex = carouselEntries.findIndex((filter) => filter.id === selectedFilterId)
  const selectedIndexForNavigation = Math.max(0, selectedCarouselIndex)
  const filterCategories = useMemo(
    () => FILTER_CATEGORIES.filter((category): category is LocalFilterCategory => category !== 'Advanced'),
    [],
  )
  const registerLivePreview = useCallback((canvas: HTMLCanvasElement, observe: boolean) => {
    if (observe) {
      livePreviewRefs.current.add(canvas)
      const observer = canvas.closest('[data-filter-preview-root="carousel"]')
        ? carouselObserverRef.current
        : catalogObserverRef.current
      observer?.observe(canvas)
      return
    }

    carouselObserverRef.current?.unobserve(canvas)
    catalogObserverRef.current?.unobserve(canvas)
    livePreviewRefs.current.delete(canvas)
    setVisiblePreviewCanvases((current) => {
      if (!current.has(canvas)) return current
      const next = new Set(current)
      next.delete(canvas)
      return next
    })
  }, [])

  const drawLivePreviews = useCallback(() => {
    if (
      !cameraActive ||
      !cameraVideo ||
      document.visibilityState !== 'visible' ||
      cameraVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
      cameraVideo.videoWidth <= 0 ||
      cameraVideo.videoHeight <= 0
    ) return

    const targets = 'IntersectionObserver' in window
      ? [...visiblePreviewCanvases]
      : [...livePreviewRefs.current].filter((canvas) => {
          const bounds = canvas.getBoundingClientRect()
          return bounds.bottom >= -160 &&
            bounds.top <= window.innerHeight + 160 &&
            bounds.right >= -160 &&
            bounds.left <= window.innerWidth + 160
        })
    if (!targets.length) return

    const frame = frameCanvasRef.current ?? document.createElement('canvas')
    frameCanvasRef.current = frame
    const scale = Math.min(1, 240 / Math.max(cameraVideo.videoWidth, cameraVideo.videoHeight))
    const width = Math.max(1, Math.round(cameraVideo.videoWidth * scale))
    const height = Math.max(1, Math.round(cameraVideo.videoHeight * scale))
    if (frame.width !== width || frame.height !== height) {
      frame.width = width
      frame.height = height
    }

    const context = frame.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, width, height)
    context.save()
    if (mirrorPreview) {
      context.translate(width, 0)
      context.scale(-1, 1)
    }
    context.drawImage(cameraVideo, 0, 0, width, height)
    context.restore()

    const processor = processorRef.current ?? (processorRef.current = createFilterProcessor())
    for (const target of targets) {
      const filterId = target.dataset.filterId
      if (!filterId || !target.isConnected) continue
      const filter = FILTERS.find((entry) => entry.id === filterId)
      const maxDimension = filter?.effect && EXPENSIVE_EFFECTS.has(filter.effect) ? 72 : 112
      const filterIntensity = filterId === selectedFilterId ? intensity / 100 : 1
      processor.render(frame, target, filterId, filterIntensity, maxDimension, 41, adjustments)
    }
  }, [
    adjustments,
    cameraActive,
    cameraVideo,
    intensity,
    mirrorPreview,
    selectedFilterId,
    visiblePreviewCanvases,
  ])

  useEffect(() => {
    if (!cameraActive || !cameraVideo || !('IntersectionObserver' in window)) {
      carouselObserverRef.current?.disconnect()
      catalogObserverRef.current?.disconnect()
      carouselObserverRef.current = null
      catalogObserverRef.current = null
      setVisiblePreviewCanvases(new Set())
      return
    }

    const updateVisibleCanvases: IntersectionObserverCallback = (entries) => {
      setVisiblePreviewCanvases((current) => {
        const next = new Set(current)
        let changed = false
        for (const entry of entries) {
          const canvas = entry.target as HTMLCanvasElement
          if (entry.isIntersecting && !next.has(canvas)) {
            next.add(canvas)
            changed = true
          } else if (!entry.isIntersecting && next.has(canvas)) {
            next.delete(canvas)
            changed = true
          }
        }
        return changed ? next : current
      })
    }
    const carouselObserver = new IntersectionObserver(updateVisibleCanvases, {
      root: carouselRef.current,
      rootMargin: '0px 120px',
      threshold: 0.01,
    })
    const catalogObserver = new IntersectionObserver(updateVisibleCanvases, {
      root: null,
      rootMargin: '160px',
      threshold: 0.01,
    })
    carouselObserverRef.current = carouselObserver
    catalogObserverRef.current = catalogObserver
    for (const canvas of livePreviewRefs.current) {
      const observer = canvas.closest('[data-filter-preview-root="carousel"]')
        ? carouselObserver
        : catalogObserver
      observer.observe(canvas)
    }
    return () => {
      carouselObserver.disconnect()
      catalogObserver.disconnect()
      if (carouselObserverRef.current === carouselObserver) carouselObserverRef.current = null
      if (catalogObserverRef.current === catalogObserver) catalogObserverRef.current = null
    }
  }, [cameraActive, cameraVideo])

  useEffect(() => {
    if (!cameraActive || !cameraVideo) return
    let intervalId: number | null = null
    const stopRendering = () => {
      if (intervalId !== null) window.clearInterval(intervalId)
      intervalId = null
    }
    const syncVisibility = () => {
      stopRendering()
      if (document.visibilityState !== 'visible') return
      drawLivePreviews()
      if (!reducedMotion) {
        intervalId = window.setInterval(drawLivePreviews, 1000 / 14)
      }
    }

    document.addEventListener('visibilitychange', syncVisibility)
    syncVisibility()
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility)
      stopRendering()
    }
  }, [cameraActive, cameraVideo, drawLivePreviews, reducedMotion])

  useEffect(() => {
    if (selectedCarouselIndex < 0) return
    document.getElementById(`filter-carousel-card-${carouselEntries[selectedCarouselIndex].id}`)
      ?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'center',
      })
  }, [carouselEntries, reducedMotion, selectedCarouselIndex])

  const selectCarouselItem = (index: number, moveFocus = false) => {
    const filter = carouselEntries[index]
    if (!filter) return
    onSelect(filter.id)
    document.getElementById(`filter-carousel-card-${filter.id}`)
      ?.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
        inline: 'center',
      })
    if (moveFocus) {
      document.getElementById(`filter-carousel-option-${filter.id}`)?.focus({ preventScroll: true })
    }
  }

  const handleCarouselKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.target instanceof Element &&
      event.target.closest('[data-filter-favorite]')
    ) return
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = Math.min(carouselEntries.length - 1, selectedIndexForNavigation + 1)
    if (event.key === 'ArrowLeft') nextIndex = Math.max(0, selectedIndexForNavigation - 1)
    if (event.key === 'Home') nextIndex = 0
    if (event.key === 'End') nextIndex = carouselEntries.length - 1
    if (nextIndex === null || nextIndex === selectedIndexForNavigation) return
    event.preventDefault()
    selectCarouselItem(nextIndex, true)
  }

  const activePosition = selectedCarouselIndex >= 0
    ? `${selectedCarouselIndex + 1} of ${carouselEntries.length}`
    : 'outside the current browse results'
  const hasLiveCamera = cameraActive && cameraVideo !== null
  const previewForFilter = (filter: FilterEntry) => hasLiveCamera
    ? <LiveFilterThumbnail filterId={filter.id} registerCanvas={registerLivePreview} />
    : <FilterThumbnail filterId={filter.id} processorRef={processorRef} />

  return (
    <section aria-labelledby="filters-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="filters-heading" className="font-serif text-2xl">Find your light</h2>
          <p aria-live="polite" aria-atomic="true" className="mt-1 truncate text-xs text-lavender-300">
            {selectedFilterName} selected · {activePosition}
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-gold-400/30 px-4 text-xs text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
        >
          <RotateCcw aria-hidden="true" className="h-3.5 w-3.5" /> Reset
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-xs text-lavender-300">
          {hasLiveCamera
            ? 'Live looks use this camera stream.'
            : 'Sample previews until you open the camera.'}
        </p>
        {!hasLiveCamera && (
          <button
            type="button"
            onClick={onStartCamera}
            disabled={cameraBusy}
            className="min-h-11 shrink-0 rounded-full bg-gold-400 px-4 text-xs font-semibold text-purple-800 transition hover:bg-[#e8d4a2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ivory-50 disabled:cursor-wait disabled:opacity-60"
          >
            {cameraBusy ? 'Starting…' : cameraError ? 'Try camera again' : 'Open camera'}
          </button>
        )}
      </div>
      {!cameraActive && cameraError && <p role="alert" className="text-xs text-pink-100">{cameraError}</p>}
      {!hasSupportedSelectedFilter && (
        <p role="status" className="text-xs text-lavender-300">
          This saved look is outside the browser filter library. Choose a browser look to replace it.
        </p>
      )}

      <div className="rounded-xl border border-gold-400/20 bg-plum-950 p-2">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <span aria-live="polite" aria-atomic="true" className="text-xs font-medium text-ivory-50">
            Live filter carousel · {activeCategory === 'All' ? 'All looks' : activeCategory}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => selectCarouselItem(Math.max(0, selectedIndexForNavigation - 1))}
              disabled={selectedIndexForNavigation === 0}
              aria-label="Previous look in filter carousel"
              title="Previous look"
              className="grid h-11 w-11 place-items-center rounded-full border border-gold-400/25 text-ivory-50 transition hover:border-gold-400 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
            >
              <ChevronLeft aria-hidden="true" size={18} />
            </button>
            <button
              type="button"
              onClick={() => selectCarouselItem(Math.min(carouselEntries.length - 1, selectedIndexForNavigation + 1))}
              disabled={selectedIndexForNavigation >= carouselEntries.length - 1}
              aria-label="Next look in filter carousel"
              title="Next look"
              className="grid h-11 w-11 place-items-center rounded-full border border-gold-400/25 text-ivory-50 transition hover:border-gold-400 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
            >
              <ChevronRight aria-hidden="true" size={18} />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          data-filter-preview-root="carousel"
          role="region"
          aria-label="Filter carousel. Use the arrow keys to select looks or swipe to scroll."
          tabIndex={0}
          onKeyDown={handleCarouselKeyDown}
          className="flex h-[112px] snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-1 py-1 [scrollbar-color:#76539A_#24152F] [scrollbar-width:thin] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 md:h-[132px] md:gap-3"
          style={{ touchAction: 'pan-x' }}
        >
          {carouselEntries.map((filter) => {
            return (
              <FilterOptionCard
                key={filter.id}
                filter={filter}
                selected={selectedFilterId === filter.id}
                favorite={favorites.includes(filter.id)}
                preview={previewForFilter(filter)}
                onSelect={onSelect}
                onToggleFavorite={onToggleFavorite}
                selectId={`filter-carousel-option-${filter.id}`}
                cardId={`filter-carousel-card-${filter.id}`}
                className="h-full w-[118px] shrink-0 snap-center sm:w-[132px] md:w-[144px]"
              />
            )
          })}
        </div>

        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {hasLiveCamera
            ? 'Live previews use the existing camera stream and update at up to fourteen frames per second.'
            : 'Camera is off; filter previews use a sample image.'}
        </p>
      </div>

      <div role="group" aria-label="Quick filter collections" className="flex flex-wrap gap-2">
        {(['All', 'Favorites', 'Recent'] as const).map((category) => {
          const count = category === 'Favorites'
            ? new Set(favorites.filter((id) => AVAILABLE_FILTER_IDS.has(id))).size
            : category === 'Recent'
              ? new Set(recentFilters.filter((id) => AVAILABLE_FILTER_IDS.has(id))).size
              : AVAILABLE_FILTER_IDS.size
          return (
            <button
              key={category}
              type="button"
              onClick={() => updateCategory(category)}
              aria-pressed={activeCategory === category}
              className={`min-h-11 rounded-full border px-4 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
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

      <div className="flex items-center gap-3 rounded-xl border border-gold-400/20 bg-emerald-800/20 px-4 py-3">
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
          disabled={selectedFilterId === ORIGINAL_FILTER_ID || !hasSupportedSelectedFilter}
        />
        <output htmlFor="filter-intensity" className="w-10 text-right text-xs tabular-nums text-lavender-300">
          {selectedFilterId === ORIGINAL_FILTER_ID ? 0 : intensity}%
        </output>
      </div>

      <button
        type="button"
        aria-expanded={showAllFilters}
        aria-controls="all-filter-catalog"
        onClick={() => setShowAllFilters((open) => !open)}
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-gold-400/25 bg-plum-950 px-4 py-3 text-sm text-ivory-50 transition-colors hover:border-gold-400/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
      >
        <span>{showAllFilters ? 'Hide all filters' : 'Show all filters'}</span>
        <span className="text-xs text-lavender-300">{orderedResults.length} shown · {AVAILABLE_FILTER_IDS.size} total</span>
      </button>

      <div id="all-filter-catalog" hidden={!showAllFilters}>
        {showAllFilters && (
          <div className="space-y-4 rounded-xl border border-gold-400/20 bg-plum-950 p-4">
            <p className="text-xs text-lavender-300" role="status">
              {hasLiveCamera
                ? 'Live camera previews load as each look comes into view.'
                : 'Sample previews are shown while the camera is off. Open the camera to see live looks.'}
            </p>
            <label className="flex min-h-11 items-center gap-3 rounded-xl border border-gold-400/20 bg-plum-900 px-3 focus-within:border-gold-400/70">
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

            <div role="group" aria-label="Filter categories" className="flex gap-2 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-color:#76539A_#24152F] [scrollbar-width:thin]">
              {(['All', ...filterCategories] as const).map((category) => {
                const count = category === 'All'
                  ? AVAILABLE_FILTER_IDS.size
                  : FILTERS.filter((filter) => filter.category === category).length
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => updateCategory(category)}
                    aria-pressed={activeCategory === category}
                    className={`min-h-11 shrink-0 rounded-full border px-4 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
                      activeCategory === category
                        ? 'border-gold-400 bg-gold-400 text-purple-800'
                        : 'border-gold-400/25 bg-emerald-800/20 text-lavender-300 hover:border-gold-400/60 hover:text-ivory-50'
                    }`}
                  >
                    {category}<span className="ml-1 opacity-70">{count}</span>
                  </button>
                )
              })}
            </div>

            <p aria-live="polite" className="text-xs text-lavender-300">
              {orderedResults.length
                ? `${orderedResults.length} ${orderedResults.length === 1 ? 'look' : 'looks'} · ${selectedFilterName} selected`
                : query
                  ? 'No filters match that search.'
                  : activeCategory === 'Favorites'
                    ? 'No favorite looks yet. Add one with the heart button.'
                    : activeCategory === 'Recent'
                      ? 'No recent looks yet. Choose a look to start your history.'
                      : 'No looks in this category.'}
            </p>

            {orderedResults.length > 0 && (
              <div
                data-filter-preview-root="catalog"
                role="group"
                aria-label="All matching camera filters"
                className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4"
              >
                {orderedResults.map((filter) => (
                  <FilterOptionCard
                    key={filter.id}
                    filter={filter}
                    selected={selectedFilterId === filter.id}
                    favorite={favorites.includes(filter.id)}
                    preview={previewForFilter(filter)}
                    onSelect={onSelect}
                    onToggleFavorite={onToggleFavorite}
                    selectId={`filter-catalog-option-${filter.id}`}
                    cardId={`filter-catalog-card-${filter.id}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
