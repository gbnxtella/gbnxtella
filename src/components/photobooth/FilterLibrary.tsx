'use client'

import { useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, Heart, RotateCcw, Search, Sparkles } from 'lucide-react'
import {
  FILTERS,
  FILTER_CATEGORIES,
  ORIGINAL_FILTER_ID,
  createFilterProcessor,
  createFilterSample,
} from '@/lib/photobooth/filters'
import type { FilterCategory } from '@/lib/photobooth/filters'

type FilterLibraryProps = {
  selectedFilterId: string
  intensity: number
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
}

const sample = createFilterSample()

function FilterThumbnail({ filterId }: { filterId: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let disposed = false
    const image = new Image()
    image.onload = () => {
      if (disposed || !ref.current) return
      createFilterProcessor().render(image, ref.current, filterId, 1, 112, 63)
    }
    image.src = sample
    return () => { disposed = true }
  }, [filterId])

  return <canvas ref={ref} aria-hidden="true" className="aspect-video w-full rounded-md bg-[#382842]" />
}

export function FilterLibrary({
  selectedFilterId,
  intensity,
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
}: FilterLibraryProps) {
  const query = search.trim().toLocaleLowerCase()
  const results = FILTERS.filter((filter) => {
    if (activeCategory === 'Favorites' && !favorites.includes(filter.id)) return false
    if (activeCategory === 'Recent' && !recentFilters.includes(filter.id)) return false
    if (activeCategory !== 'All' && activeCategory !== 'Favorites' && activeCategory !== 'Recent' && filter.category !== activeCategory) return false
    return !query || filter.name.toLocaleLowerCase().includes(query) || filter.category.toLocaleLowerCase().includes(query)
  })
  const orderedResults = activeCategory === 'Recent'
    ? [...results].sort((a, b) => recentFilters.indexOf(a.id) - recentFilters.indexOf(b.id))
    : results
  const filterGridRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (filterGridRef.current) filterGridRef.current.scrollLeft = 0
  }, [activeCategory, query])

  const scrollFilters = (direction: 'left' | 'right') => {
    const filterGrid = filterGridRef.current
    if (!filterGrid) return
    filterGrid.scrollBy({
      left: direction === 'left' ? -filterGrid.clientWidth * 0.8 : filterGrid.clientWidth * 0.8,
      behavior: 'smooth',
    })
  }

  return (
    <section aria-labelledby="filters-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="filters-heading" className="font-serif text-2xl">Find your light</h2>
          <p className="mt-1 text-xs text-lavender-300">{FILTERS.length} real-time looks · adjust the strength anytime</p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/30 px-4 text-xs text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>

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

      <div role="group" aria-label="Filter categories" className="flex gap-2 overflow-x-auto pb-2">
        {(['All', ...FILTER_CATEGORIES, 'Favorites', 'Recent'] as const).map((category) => {
          const count = category === 'Favorites'
            ? favorites.length
            : category === 'Recent'
              ? recentFilters.length
              : category === 'All' ? FILTERS.length : FILTERS.filter((item) => item.category === category).length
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

      <div className="flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-xs text-lavender-300">
          {orderedResults.length
            ? `${orderedResults.length} looks · scroll sideways to browse`
            : 'No filters to show'}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => scrollFilters('left')}
            disabled={!orderedResults.length}
            aria-label="Scroll filters left"
            className="grid h-11 w-11 place-items-center rounded-full border border-gold-400/25 text-ivory-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </button>
          <button
            type="button"
            onClick={() => scrollFilters('right')}
            disabled={!orderedResults.length}
            aria-label="Scroll filters right"
            className="grid h-11 w-11 place-items-center rounded-full border border-gold-400/25 text-ivory-50 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
          >
            <ChevronRight aria-hidden="true" size={18} />
          </button>
        </div>
      </div>

      {orderedResults.length ? (
        <div
          ref={filterGridRef}
          role="group"
          aria-label="Available photo filters. Swipe or scroll horizontally to browse."
          tabIndex={0}
          className="grid max-h-[20rem] grid-flow-col grid-rows-2 auto-cols-[8rem] snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
        >
          {orderedResults.map((filter) => {
            const selected = selectedFilterId === filter.id
            const favorite = favorites.includes(filter.id)
            return (
              <div key={filter.id} className={`relative min-w-0 snap-start rounded-xl border p-1.5 transition ${
                selected ? 'border-gold-400 bg-gold-400/10' : 'border-gold-400/15 bg-plum-900/45'
              }`}>
                <button
                  type="button"
                  onClick={() => onSelect(filter.id)}
                  aria-pressed={selected}
                  className="block w-full rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
                >
                  <FilterThumbnail filterId={filter.id} />
                  <span className="mt-1 block truncate px-1 text-xs font-medium text-ivory-50">{filter.name}</span>
                  <span className="block truncate px-1 pb-1 text-[10px] text-lavender-300">{filter.category}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(filter.id)}
                  aria-label={`${favorite ? 'Remove' : 'Add'} ${filter.name} ${favorite ? 'from' : 'to'} favorites`}
                  aria-pressed={favorite}
                  className={`absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-plum-900/80 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
                    favorite ? 'text-pink-200' : 'text-ivory-50 hover:text-pink-200'
                  }`}
                >
                  <Heart className="h-4 w-4" fill={favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
            )
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-gold-400/15 p-5 text-center text-sm text-lavender-300">
          {query ? 'No filters match that search.' : 'No filters here yet. Tap the heart on a look to save it.'}
        </p>
      )}
    </section>
  )
}
