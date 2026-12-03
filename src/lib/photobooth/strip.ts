import { createFilterProcessor, ORIGINAL_FILTER_ID } from './filters'
import type { PhotoAdjustments } from './filters'
import { isPhotoReadyForExport } from './export-readiness'
import { getPhotoRenderSource } from './photo-render-source'

export type StripFormat = '2x6' | '6x2' | '4x6' | '6x4' | 'square' | '4x5' | '9x16' | 'custom'
export type StripCategory = 'Classic strips' | 'Instant film' | 'Photo grids' | 'Romantic' | 'Keepsakes'
export type StripTemplateId = string
export type StripLayoutKind = 'stack' | 'horizontal' | 'grid' | 'collage' | 'polaroid' | 'film' | 'editorial' | 'contact'

export type StripPhoto = {
  id: string
  data: string
  originalData?: string
  filterId: string
  intensity: number
  createdAt: number
  processingType?: 'realtime' | 'advanced'
  advancedEffectId?: string
  processingStatus?: 'pending' | 'complete' | 'error'
  processingError?: string
  adjustments?: PhotoAdjustments
  cropZoom?: number
  cropX?: number
  cropY?: number
}

export type StickerDefinition = {
  id: string
  name: string
  category: 'Romantic' | 'Vintage' | 'Aesthetic'
  symbol: string
  color: string
}

export type StripDecoration = {
  id: string
  stickerId: string
  x: number
  y: number
  size: number
  rotation: number
  layer: 'under-text' | 'over-text'
  color: string
}

export type StripOptions = {
  caption: string
  customText: string
  showCustomText: boolean
  showDate: boolean
  dateText: string
  flowers: boolean
  borderColor: string
  borderWidth: number
  frameSpacing: number
  cornerRadius: number
  backgroundColor: string
  paperColor: string
  textColor: string
  fontFamily: 'Georgia' | 'Arial' | 'Trebuchet MS' | 'cursive'
  textAlign: 'left' | 'center' | 'right'
  texture: 'none' | 'paper' | 'film'
  format: StripFormat
  customWidthIn: number
  customHeightIn: number
  transparentBackground: boolean
  decorations: StripDecoration[]
}

export type StripTemplate = {
  id: StripTemplateId
  name: string
  category: StripCategory
  format: StripFormat
  slots: number
  aspectRatio: number
  layout: StripLayoutKind
  background: string
  paper: string
  ink: string
  accent: string
  subtitle: string
  texture: 'paper' | 'film' | 'none'
  columns?: number
  decorations: StripDecoration[]
}

export const STICKERS: readonly StickerDefinition[] = [
  { id: 'heart', name: 'Little heart', category: 'Romantic', symbol: '♥', color: '#cf6b89' },
  { id: 'rose', name: 'Rose', category: 'Romantic', symbol: '❀', color: '#d27891' },
  { id: 'tulip', name: 'Tulip', category: 'Romantic', symbol: '✿', color: '#d58a9a' },
  { id: 'flower', name: 'Flower', category: 'Romantic', symbol: '✾', color: '#e1b665' },
  { id: 'butterfly', name: 'Butterfly', category: 'Romantic', symbol: '🦋', color: '#a98ac6' },
  { id: 'love-note', name: 'Love note', category: 'Romantic', symbol: '♡', color: '#b87183' },
  { id: 'film-label', name: 'Film label', category: 'Vintage', symbol: '▰', color: '#d6b56d' },
  { id: 'date-stamp', name: 'Date stamp', category: 'Vintage', symbol: '✳', color: '#9b7955' },
  { id: 'retro-star', name: 'Retro star', category: 'Vintage', symbol: '✦', color: '#c88c54' },
  { id: 'washi-tape', name: 'Washi tape', category: 'Vintage', symbol: '▰', color: '#c88795' },
  { id: 'sparkle', name: 'Sparkle', category: 'Aesthetic', symbol: '✧', color: '#d6b56d' },
  { id: 'star', name: 'Star', category: 'Aesthetic', symbol: '★', color: '#d6b56d' },
  { id: 'bow', name: 'Bow', category: 'Aesthetic', symbol: '୨୧', color: '#d28a9d' },
  { id: 'ribbon', name: 'Ribbon', category: 'Aesthetic', symbol: '〰', color: '#a786b9' },
  { id: 'cloud', name: 'Cloud', category: 'Aesthetic', symbol: '☁', color: '#c9b6e4' },
  { id: 'doodle', name: 'Doodle', category: 'Aesthetic', symbol: '〰', color: '#a786b9' },
]

const originalDesigns: readonly Omit<StripTemplate, 'aspectRatio'>[] = [
  { id: 'classic-vintage', name: 'Classic Vintage Photo Booth', category: 'Keepsakes', format: '4x6', slots: 4, background: '#35204f', paper: '#fff7ed', ink: '#35204f', accent: '#d6b56d', layout: 'stack', subtitle: 'A LITTLE PHOTO BOOTH MOMENT', texture: 'film', decorations: [] },
  { id: 'romantic-film', name: 'Romantic Film Strip', category: 'Keepsakes', format: '4x6', slots: 4, background: '#f1d9c8', paper: '#fff7ed', ink: '#5d3e53', accent: '#b76f78', layout: 'film', subtitle: 'LOVE, FRAME BY FRAME', texture: 'film', decorations: [] },
  { id: 'purple-emerald', name: 'Purple and Emerald', category: 'Keepsakes', format: '4x6', slots: 4, background: '#24152f', paper: '#075b46', ink: '#fff7ed', accent: '#d6b56d', layout: 'grid', subtitle: 'GARDEN MEMORIES', texture: 'none', decorations: [] },
  { id: 'minimal-ivory', name: 'Minimalist Ivory', category: 'Keepsakes', format: '4x6', slots: 4, background: '#ece0cf', paper: '#fffaf3', ink: '#35204f', accent: '#b38d55', layout: 'grid', subtitle: 'A MOMENT TO KEEP', texture: 'paper', decorations: [] },
  { id: 'polaroid-memories', name: 'Polaroid Memories', category: 'Keepsakes', format: '4x6', slots: 4, background: '#e5d6c6', paper: '#fffdf8', ink: '#35204f', accent: '#d7aa69', layout: 'polaroid', subtitle: 'INSTANT MEMORIES', texture: 'paper', decorations: [] },
  { id: 'retro-90s', name: 'Retro 1990s', category: 'Keepsakes', format: '4x6', slots: 4, background: '#32254a', paper: '#f5ead5', ink: '#342342', accent: '#ed8e65', layout: 'film', subtitle: 'EXPOSED WITH LOVE', texture: 'film', decorations: [] },
  { id: 'love-story', name: 'Love Story', category: 'Keepsakes', format: '4x6', slots: 4, background: '#ead1d6', paper: '#fff7ed', ink: '#693e59', accent: '#b36e7c', layout: 'editorial', subtitle: 'OUR LITTLE LOVE STORY', texture: 'paper', decorations: [] },
  { id: 'golden-memories', name: 'Golden Memories', category: 'Keepsakes', format: '4x6', slots: 4, background: '#45301e', paper: '#fff4dc', ink: '#48331e', accent: '#d6b56d', layout: 'stack', subtitle: 'GOLDEN HOUR, ALWAYS', texture: 'film', decorations: [] },
  { id: 'flower-garden', name: 'Flower Garden', category: 'Keepsakes', format: '4x6', slots: 4, background: '#d9e3ce', paper: '#fff7ed', ink: '#315f4c', accent: '#d58c9b', layout: 'grid', subtitle: 'A GARDEN FULL OF US', texture: 'paper', decorations: [] },
  { id: 'elegant-editorial', name: 'Elegant Editorial', category: 'Keepsakes', format: '4x6', slots: 4, background: '#eeece7', paper: '#fbfaf7', ink: '#242322', accent: '#a1845d', layout: 'editorial', subtitle: 'MEMORY NO. 01', texture: 'none', decorations: [] },
]

type Palette = { background: string; paper: string; ink: string; accent: string }

const palettes: readonly Palette[] = [
  { background: '#35204f', paper: '#fff7ed', ink: '#35204f', accent: '#d6b56d' },
  { background: '#075b46', paper: '#f6f1e7', ink: '#284e3d', accent: '#d58c9b' },
  { background: '#76539a', paper: '#fbf4ef', ink: '#49345f', accent: '#e0b0bd' },
  { background: '#ead1d6', paper: '#fff7ed', ink: '#693e59', accent: '#b36e7c' },
  { background: '#45301e', paper: '#fff4dc', ink: '#48331e', accent: '#d6b56d' },
  { background: '#24152f', paper: '#f5eaf0', ink: '#35204f', accent: '#c58b9b' },
  { background: '#d9e3ce', paper: '#fffaf3', ink: '#315f4c', accent: '#d58c9b' },
  { background: '#eeece7', paper: '#fbfaf7', ink: '#242322', accent: '#a1845d' },
]

function createTemplate(
  id: string,
  name: string,
  category: StripCategory,
  format: StripFormat,
  slots: number,
  layout: StripLayoutKind,
  paletteIndex: number,
  subtitle: string,
  texture: StripTemplate['texture'] = 'paper',
  columns?: number,
  decorations: StripDecoration[] = [],
): StripTemplate {
  const colors = palettes[paletteIndex % palettes.length]
  const aspectRatios: Record<StripFormat, number> = {
    '2x6': 1 / 3,
    '6x2': 3,
    '4x6': 2 / 3,
    '6x4': 1.5,
    square: 1,
    '4x5': 0.8,
    '9x16': 9 / 16,
    custom: 2 / 3,
  }
  return {
    id,
    name,
    category,
    format,
    slots,
    aspectRatio: aspectRatios[format],
    layout,
    ...colors,
    subtitle,
    texture,
    columns,
    decorations,
  }
}

const classicTemplates = [
  createTemplate('classic-2x6-3', 'Classic 2×6 · 3 photos', 'Classic strips', '2x6', 3, 'stack', 0, 'A LITTLE MOMENT, KEPT', 'film'),
  createTemplate('classic-2x6-4', 'Classic 2×6 · 4 photos', 'Classic strips', '2x6', 4, 'film', 4, 'LOVE, FRAME BY FRAME', 'film'),
  createTemplate('classic-2x6-5', 'Classic 2×6 · 5 photos', 'Classic strips', '2x6', 5, 'stack', 2, 'FIVE LITTLE MEMORIES', 'film'),
  createTemplate('classic-2x6-6', 'Classic 2×6 · 6 photos', 'Classic strips', '2x6', 6, 'film', 5, 'SIX FRAMES OF US', 'film'),
  createTemplate('horizontal-photo-strip', 'Horizontal Photo Strip', 'Classic strips', '6x2', 4, 'horizontal', 1, 'A LITTLE PHOTO BOOTH MOMENT', 'film'),
  createTemplate('four-cut-strip', 'Four-Cut Photo Strip', 'Classic strips', '2x6', 4, 'stack', 0, 'FOUR CUTS, ONE STORY', 'film'),
  createTemplate('three-cut-strip', 'Three-Cut Photo Strip', 'Classic strips', '2x6', 3, 'stack', 3, 'THREE MOMENTS TO KEEP'),
  createTemplate('two-photo-vertical', 'Two-Photo Vertical Strip', 'Classic strips', '2x6', 2, 'stack', 2, 'TOGETHER, ALWAYS'),
  createTemplate('two-photo-horizontal', 'Two-Photo Horizontal Strip', 'Classic strips', '6x2', 2, 'horizontal', 7, 'SIDE BY SIDE'),
  createTemplate('double-photo-strip', 'Double Photo Strip', 'Classic strips', '4x6', 2, 'grid', 5, 'DOUBLE THE MEMORIES', 'paper', 2),
  createTemplate('triple-photo-strip', 'Triple Photo Strip', 'Classic strips', '6x4', 3, 'horizontal', 4, 'THREE LITTLE MOMENTS'),
  createTemplate('quadruple-photo-strip', 'Quadruple Photo Strip', 'Classic strips', '4x6', 4, 'grid', 0, 'FOUR FRAMES TOGETHER', 'paper', 2),
]

const instantTemplates = [
  createTemplate('classic-polaroid', 'Classic Polaroid', 'Instant film', '4x5', 1, 'polaroid', 7, 'A MOMENT TO KEEP'),
  createTemplate('double-polaroid', 'Double Polaroid', 'Instant film', '6x4', 2, 'polaroid', 2, 'TWO FRAMES, ONE STORY'),
  createTemplate('polaroid-stack', 'Polaroid Stack', 'Instant film', '4x6', 4, 'polaroid', 4, 'INSTANT MEMORIES'),
  createTemplate('polaroid-collage', 'Polaroid Collage', 'Instant film', 'square', 5, 'collage', 3, 'OUR LITTLE MOMENTS'),
  createTemplate('polaroid-grid', 'Polaroid Grid', 'Instant film', 'square', 4, 'grid', 7, 'A DAY IN FRAMES', 'paper', 2),
  createTemplate('mini-polaroid-collection', 'Mini Polaroid Collection', 'Instant film', '4x6', 6, 'polaroid', 0, 'LITTLE THINGS, FOREVER'),
  createTemplate('vintage-instant-film', 'Vintage Instant Film', 'Instant film', '4x5', 2, 'polaroid', 4, 'SAVED IN SOFT LIGHT', 'film'),
  createTemplate('hanging-polaroid-frames', 'Hanging Polaroid Frames', 'Instant film', '6x4', 3, 'polaroid', 6, 'HUNG UP ON THIS DAY'),
  createTemplate('polaroid-scrapbook', 'Polaroid Scrapbook', 'Instant film', '4x6', 4, 'collage', 3, 'A PAGE FROM US'),
  createTemplate('polaroid-memory-wall', 'Polaroid Memory Wall', 'Instant film', 'square', 6, 'grid', 1, 'WALL OF LITTLE JOYS', 'paper', 3),
]

const gridTemplates = [
  createTemplate('grid-2x2', '2×2 Photo Grid', 'Photo grids', '4x6', 4, 'grid', 7, 'FOUR FAVORITE FRAMES', 'none', 2),
  createTemplate('grid-3x3', '3×3 Photo Grid', 'Photo grids', 'square', 9, 'grid', 1, 'NINE LITTLE MOMENTS', 'paper', 3),
  createTemplate('grid-2x3', '2×3 Photo Grid', 'Photo grids', '4x6', 6, 'grid', 2, 'A LITTLE GALLERY', 'paper', 2),
  createTemplate('grid-3x2', '3×2 Photo Grid', 'Photo grids', '6x4', 6, 'grid', 0, 'SIX FRAMES, ONE DAY', 'paper', 3),
  createTemplate('asymmetrical-magazine-grid', 'Asymmetrical Magazine Grid', 'Photo grids', '4x6', 5, 'collage', 5, 'THE LOVELY ISSUE'),
  createTemplate('editorial-photo-grid', 'Editorial Photo Grid', 'Photo grids', '4x5', 4, 'editorial', 7, 'A STUDY IN US'),
  createTemplate('minimalist-grid', 'Minimalist Grid', 'Photo grids', 'square', 4, 'grid', 7, 'SIMPLE THINGS', 'none', 2),
  createTemplate('rounded-photo-grid', 'Rounded Photo Grid', 'Photo grids', '4x5', 6, 'grid', 6, 'SOFT EDGES, SWEET DAYS', 'paper', 2),
  createTemplate('film-contact-sheet', 'Film Contact Sheet', 'Photo grids', '4x6', 8, 'contact', 4, 'ROLL NO. 01', 'film', 2),
  createTemplate('mixed-size-collage', 'Mixed-Size Collage', 'Photo grids', 'square', 5, 'collage', 3, 'PIECES OF A PERFECT DAY'),
]

const romanticNames: readonly [string, string, StripFormat, number, StripLayoutKind, number, string][] = [
  ['purple-romance', 'Purple Romance', '4x6', 4, 'stack', 0, 'OUR PURPLE HOUR'],
  ['emerald-love', 'Emerald Love', '4x5', 4, 'grid', 1, 'GROWING TOGETHER'],
  ['lavender-memories', 'Lavender Memories', 'square', 4, 'polaroid', 2, 'LAVENDER DAYS'],
  ['tulip-garden', 'Tulip Garden', '4x6', 4, 'grid', 6, 'A GARDEN FULL OF US'],
  ['blooming-love', 'Blooming Love', '4x5', 3, 'editorial', 3, 'LOVE IN FULL BLOOM'],
  ['golden-memories-romance', 'Golden Memories', '2x6', 4, 'film', 4, 'GOLDEN HOUR, ALWAYS'],
  ['vintage-love-letter', 'Vintage Love Letter', '4x6', 3, 'polaroid', 4, 'SEALED WITH A KISS'],
  ['sweet-moments', 'Sweet Moments', '6x4', 4, 'grid', 3, 'SWEETNESS, SAVED'],
  ['dreamy-polaroid', 'Dreamy Polaroid', '4x5', 2, 'polaroid', 2, 'A DREAM TO KEEP'],
  ['love-story-film', 'Love Story Film', '2x6', 5, 'film', 5, 'LOVE, FRAME BY FRAME'],
  ['champagne-memories', 'Champagne Memories', '6x4', 4, 'editorial', 4, 'A TOAST TO US'],
  ['floral-scrapbook', 'Floral Scrapbook', '4x6', 5, 'collage', 6, 'PRESSED FLOWERS & DAYS'],
  ['midnight-romance', 'Midnight Romance', '9x16', 3, 'stack', 5, 'AFTER HOURS'],
  ['soft-pastel', 'Soft Pastel', '4x5', 4, 'grid', 2, 'SOFTLY, ALWAYS'],
  ['elegant-ivory', 'Elegant Ivory', '4x6', 4, 'editorial', 7, 'A MOMENT TO KEEP'],
  ['rose-garden', 'Rose Garden', 'square', 4, 'grid', 3, 'WHERE OUR STORY BLOOMS'],
  ['butterfly-memories', 'Butterfly Memories', '4x5', 3, 'polaroid', 6, 'LIGHT AS A WING'],
  ['our-little-moments', 'Our Little Moments', '6x4', 6, 'grid', 1, 'LITTLE MOMENTS, BIG LOVE'],
  ['forever-together', 'Forever Together', '4x6', 4, 'stack', 0, 'FOREVER, IN THIS FRAME'],
  ['aesthetic-film-strip', 'Aesthetic Film Strip', '2x6', 4, 'film', 2, 'A ROLL OF US'],
]

const romanticTemplates = romanticNames.map(([id, name, format, slots, layout, paletteIndex, subtitle], index) =>
  createTemplate(id, name, 'Romantic', format, slots, layout, paletteIndex, subtitle, index % 3 === 0 ? 'film' : 'paper'),
)

export const STRIP_TEMPLATES: readonly StripTemplate[] = [
  ...classicTemplates,
  ...instantTemplates,
  ...gridTemplates,
  ...romanticTemplates,
  ...originalDesigns.map((template) => ({
    ...template,
    aspectRatio: template.format === '4x6' ? 2 / 3 : 1,
  })),
]

export const STRIP_FORMATS: readonly { id: StripFormat; label: string; ratio: string }[] = [
  { id: '2x6', label: '2 × 6 in · portrait', ratio: '1:3' },
  { id: '6x2', label: '6 × 2 in · landscape', ratio: '3:1' },
  { id: '4x6', label: '4 × 6 in · portrait', ratio: '2:3' },
  { id: '6x4', label: '6 × 4 in · landscape', ratio: '3:2' },
  { id: 'square', label: 'Square', ratio: '1:1' },
  { id: '4x5', label: '4 × 5 in · portrait', ratio: '4:5' },
  { id: '9x16', label: '9:16 · story', ratio: '9:16' },
  { id: 'custom', label: 'Custom dimensions', ratio: 'custom' },
]

export const DEFAULT_STRIP_OPTIONS: StripOptions = {
  caption: 'A little memory of Ella',
  customText: '',
  showCustomText: false,
  showDate: true,
  dateText: new Date().toISOString().slice(0, 10),
  flowers: false,
  borderColor: '#d6b56d',
  borderWidth: 12,
  frameSpacing: 18,
  cornerRadius: 16,
  backgroundColor: '#35204f',
  paperColor: '#fff7ed',
  textColor: '#35204f',
  fontFamily: 'Georgia',
  textAlign: 'center',
  texture: 'none',
  format: '4x6',
  customWidthIn: 4,
  customHeightIn: 6,
  transparentBackground: false,
  decorations: [],
}

export function getStripCanvasDimensions(
  format: StripFormat,
  outputWidth: number,
  customWidthIn = 4,
  customHeightIn = 6,
): { width: number; height: number } {
  const ratios: Record<Exclude<StripFormat, 'custom'>, number> = {
    '2x6': 1 / 3,
    '6x2': 3,
    '4x6': 2 / 3,
    '6x4': 1.5,
    square: 1,
    '4x5': 0.8,
    '9x16': 9 / 16,
  }
  const ratio = format === 'custom'
    ? Math.max(1 / 8, Math.min(8, customWidthIn / Math.max(0.5, customHeightIn)))
    : ratios[format]
  const width = Math.max(1, Math.round(outputWidth))
  return { width, height: Math.max(1, Math.round(width / ratio)) }
}

function loadImage(data: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('A saved photo could not be loaded for the composition.'))
    image.src = data
  })
}

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  context.beginPath()
  context.moveTo(x + r, y)
  context.arcTo(x + width, y, x + width, y + height, r)
  context.arcTo(x + width, y + height, x, y + height, r)
  context.arcTo(x, y + height, x, y, r)
  context.arcTo(x, y, x + width, y, r)
  context.closePath()
}

type PhotoRect = { x: number; y: number; width: number; height: number; angle: number }

function photoRects(
  template: StripTemplate,
  count: number,
  width: number,
  top: number,
  bottom: number,
  spacing: number,
): PhotoRect[] {
  const margin = width * 0.11
  const gap = Math.max(width * 0.012, spacing * (width / 720))
  const contentWidth = width - margin * 2
  const contentHeight = Math.max(1, bottom - top)

  if (template.layout === 'horizontal') {
    const cellWidth = (contentWidth - gap * (count - 1)) / count
    return Array.from({ length: count }, (_, index) => ({
      x: margin + index * (cellWidth + gap),
      y: top + contentHeight * 0.12,
      width: cellWidth,
      height: contentHeight * 0.76,
      angle: 0,
    }))
  }

  if (template.layout === 'grid' || template.layout === 'contact') {
    const columns = template.columns ?? (count <= 4 ? 2 : 3)
    const rows = Math.ceil(count / columns)
    const cellWidth = (contentWidth - gap * (columns - 1)) / columns
    const cellHeight = (contentHeight - gap * (rows - 1)) / rows
    return Array.from({ length: count }, (_, index) => ({
      x: margin + (index % columns) * (cellWidth + gap),
      y: top + Math.floor(index / columns) * (cellHeight + gap),
      width: cellWidth,
      height: cellHeight,
      angle: 0,
    }))
  }

  if (template.layout === 'polaroid') {
    const columns = template.aspectRatio > 1.15 && count > 1 ? Math.min(3, count) : 1
    const rows = Math.ceil(count / columns)
    const cardWidth = columns === 1 ? contentWidth * 0.74 : (contentWidth - gap * (columns - 1)) / columns
    const cardHeight = Math.min((contentHeight - gap * (rows - 1)) / rows, cardWidth * 1.08)
    return Array.from({ length: count }, (_, index) => ({
      x: columns === 1
        ? (width - cardWidth) / 2 + (index % 2 ? width * 0.018 : -width * 0.018)
        : margin + (index % columns) * (cardWidth + gap),
      y: top + Math.floor(index / columns) * (cardHeight + gap) + (index % 2 ? gap * 0.12 : 0),
      width: cardWidth,
      height: cardHeight,
      angle: columns === 1 ? (index % 2 ? 0.018 : -0.018) : 0,
    }))
  }

  if (template.layout === 'collage' && count > 1) {
    const columns = 2
    const rows = Math.ceil((count - 1) / columns)
    const mainWidth = contentWidth * 0.56
    const rightWidth = contentWidth - mainWidth - gap
    const cellHeight = (contentHeight - gap * (rows - 1)) / rows
    return Array.from({ length: count }, (_, index) => {
      if (index === 0) return { x: margin, y: top, width: mainWidth, height: contentHeight, angle: 0 }
      const localIndex = index - 1
      return {
        x: margin + mainWidth + gap,
        y: top + localIndex * (cellHeight + gap),
        width: rightWidth,
        height: cellHeight,
        angle: 0,
      }
    })
  }

  if (template.layout === 'editorial' && count > 1) {
    const gapHeight = gap * (count - 1)
    const height = (contentHeight - gapHeight) / count
    return Array.from({ length: count }, (_, index) => {
      const wide = index === 0 || index % 3 === 0
      const itemWidth = wide ? contentWidth : contentWidth * 0.82
      return {
        x: wide || index % 2 ? margin : margin + contentWidth - itemWidth,
        y: top + index * (height + gap),
        width: itemWidth,
        height,
        angle: 0,
      }
    })
  }

  const inset = template.layout === 'film' ? width * 0.16 : margin
  const itemWidth = width - inset * 2
  const itemGap = gap * 0.55
  const itemHeight = (contentHeight - itemGap * (count - 1)) / count
  return Array.from({ length: count }, (_, index) => ({
    x: inset,
    y: top + index * (itemHeight + itemGap),
    width: itemWidth,
    height: itemHeight,
    angle: 0,
  }))
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  photo: StripPhoto,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const source = image as CanvasImageSource & { width: number; height: number }
  const zoom = Math.max(1, Math.min(3, photo.cropZoom ?? 1))
  const scale = Math.max(width / source.width, height / source.height) * zoom
  const cropWidth = width / scale
  const cropHeight = height / scale
  const remainingX = Math.max(0, source.width - cropWidth)
  const remainingY = Math.max(0, source.height - cropHeight)
  const cropX = remainingX / 2 + (Math.max(-1, Math.min(1, photo.cropX ?? 0)) * remainingX) / 2
  const cropY = remainingY / 2 + (Math.max(-1, Math.min(1, photo.cropY ?? 0)) * remainingY) / 2
  context.save()
  roundedRect(context, x, y, width, height, radius)
  context.clip()
  context.drawImage(image, cropX, cropY, cropWidth, cropHeight, x, y, width, height)
  context.restore()
}

function drawTexture(context: CanvasRenderingContext2D, width: number, height: number, texture: StripOptions['texture']): void {
  if (texture === 'none') return
  context.save()
  context.globalAlpha = texture === 'film' ? 0.12 : 0.065
  context.fillStyle = '#fff'
  if (texture === 'film') {
    for (let y = 0; y < height; y += Math.max(8, width / 60)) context.fillRect(0, y, width, Math.max(1, width / 900))
  } else {
    for (let index = 0; index < Math.round(width * height / 1800); index += 1) {
      const x = (index * 127 + 31) % width
      const y = (index * 211 + 17) % height
      context.fillRect(x, y, Math.max(1, width / 720), Math.max(1, width / 720))
    }
  }
  context.restore()
}

function drawSticker(
  context: CanvasRenderingContext2D,
  decoration: StripDecoration,
  width: number,
  height: number,
): void {
  const sticker = STICKERS.find((item) => item.id === decoration.stickerId)
  if (!sticker) return
  const x = (decoration.x / 100) * width
  const y = (decoration.y / 100) * height
  const size = Math.max(width * 0.025, Math.min(width * 0.2, (decoration.size / 100) * width))
  context.save()
  context.translate(x, y)
  context.rotate((decoration.rotation * Math.PI) / 180)
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.font = `700 ${size}px "Apple Color Emoji", "Segoe UI Emoji", sans-serif`
  context.fillStyle = decoration.color || sticker.color
  context.shadowColor = 'rgba(36,21,47,.18)'
  context.shadowBlur = size * 0.08
  context.fillText(sticker.symbol, 0, 0, size * 1.4)
  context.restore()
}

function drawText(
  context: CanvasRenderingContext2D,
  template: StripTemplate,
  options: StripOptions,
  width: number,
  height: number,
  footerTop: number,
): void {
  const alignment = options.textAlign
  const textX = alignment === 'left' ? width * 0.15 : alignment === 'right' ? width * 0.85 : width / 2
  const textWidth = width * 0.72
  const headingTop = height * 0.085
  context.textAlign = alignment
  context.textBaseline = 'middle'
  context.fillStyle = template.ink
  context.font = `600 ${Math.max(9, Math.round(width * 0.026))}px Arial, sans-serif`
  context.fillText(template.subtitle, textX, headingTop, textWidth)
  context.fillStyle = options.borderColor || template.accent
  const dividerX = alignment === 'left' ? width * 0.15 : alignment === 'right' ? width * 0.57 : width * 0.36
  context.fillRect(dividerX, headingTop + width * 0.045, width * 0.28, Math.max(1, width * 0.003))

  const footerHeight = height - footerTop
  context.fillStyle = options.textColor || template.ink
  context.font = `italic ${Math.max(12, Math.round(width * 0.043))}px "${options.fontFamily}", cursive`
  context.fillText(options.caption.trim().slice(0, 72) || 'A little memory to keep', textX, footerTop + footerHeight * 0.36, textWidth)
  if (options.showCustomText && options.customText.trim()) {
    context.font = `${Math.max(10, Math.round(width * 0.025))}px "${options.fontFamily}", cursive`
    context.fillText(options.customText.trim().slice(0, 80), textX, footerTop + footerHeight * 0.59, textWidth)
  }
  if (options.showDate) {
    context.fillStyle = template.accent
    context.font = `500 ${Math.max(8, Math.round(width * 0.022))}px Arial, sans-serif`
    context.fillText(options.dateText, textX, footerTop + footerHeight * 0.82, textWidth)
  }
}

export async function renderPhotoStrip(
  photos: readonly StripPhoto[],
  templateId: StripTemplateId,
  options: StripOptions,
  outputWidth = 720,
): Promise<HTMLCanvasElement> {
  if (photos.length < 1 || photos.length > 9) throw new Error('Choose between one and nine photos for a composition.')
  const template = STRIP_TEMPLATES.find((item) => item.id === templateId)
  if (!template) throw new Error('That composition template is no longer available. Choose another layout.')
  if (photos.length > template.slots) throw new Error(`This template holds up to ${template.slots} photos. Remove a photo or choose a larger layout.`)
  if (photos.some((photo) => !isPhotoReadyForExport(photo))) {
    throw new Error('Advanced photo effects must finish successfully before the strip can be exported.')
  }

  const format = options.format || template.format
  const { width, height } = getStripCanvasDimensions(format, outputWidth, options.customWidthIn, options.customHeightIn)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('The browser could not prepare the composition canvas.')

  const frameInset = width * 0.045
  if (!options.transparentBackground) {
    context.fillStyle = options.backgroundColor || template.background
    context.fillRect(0, 0, width, height)
    context.fillStyle = options.paperColor || template.paper
    roundedRect(context, frameInset, frameInset, width - frameInset * 2, height - frameInset * 2, width * 0.018)
    context.fill()
  } else {
    context.clearRect(0, 0, width, height)
  }
  context.strokeStyle = options.borderColor || template.accent
  context.lineWidth = Math.max(0, Math.min(48, options.borderWidth)) * (width / 720)
  if (context.lineWidth > 0) {
    roundedRect(context, frameInset, frameInset, width - frameInset * 2, height - frameInset * 2, width * 0.018)
    context.stroke()
  }

  const footerHeight = height * 0.135
  const contentTop = height * 0.16
  const contentBottom = height - footerHeight - height * 0.035
  const rects = photoRects(template, template.slots, width, contentTop, contentBottom, options.frameSpacing)
  const images = await Promise.all(photos.map(async (photo) => ({
    photo,
    image: await loadImage(getPhotoRenderSource(photo)),
  })))
  const processor = createFilterProcessor()

  for (let index = 0; index < template.slots; index += 1) {
    const rect = rects[index]
    const entry = images[index]
    context.save()
    if (rect.angle) {
      context.translate(rect.x + rect.width / 2, rect.y + rect.height / 2)
      context.rotate(rect.angle)
      context.translate(-(rect.x + rect.width / 2), -(rect.y + rect.height / 2))
    }
    if (template.layout === 'polaroid') {
      context.shadowColor = 'rgba(33,19,30,.25)'
      context.shadowBlur = width * 0.018
      context.fillStyle = options.paperColor || template.paper
      roundedRect(context, rect.x, rect.y, rect.width, rect.height, options.cornerRadius * (width / 720))
      context.fill()
      context.shadowColor = 'transparent'
    } else {
      context.fillStyle = options.borderColor || template.accent
      roundedRect(context, rect.x, rect.y, rect.width, rect.height, options.cornerRadius * (width / 720))
      context.fill()
    }

    const padding = Math.max(width * 0.008, options.borderWidth * (width / 720))
    const imageY = template.layout === 'polaroid' ? rect.y + rect.height * 0.055 : rect.y + padding
    const imageHeight = template.layout === 'polaroid' ? rect.height * 0.72 : rect.height - padding * 2
    const imageX = rect.x + padding
    const imageWidth = rect.width - padding * 2
    if (entry) {
      const photoCanvas = document.createElement('canvas')
      const isAdvanced = entry.photo.processingType === 'advanced'
      processor.render(
        entry.image,
        photoCanvas,
        isAdvanced ? ORIGINAL_FILTER_ID : entry.photo.filterId,
        isAdvanced ? 0 : entry.photo.intensity,
        Math.ceil(Math.max(imageWidth, imageHeight)),
        41,
        entry.photo.adjustments,
      )
      drawCover(context, photoCanvas, entry.photo, imageX, imageY, imageWidth, imageHeight, options.cornerRadius * (width / 720))
    } else {
      context.save()
      context.globalAlpha = 0.26
      context.fillStyle = template.accent
      roundedRect(context, imageX, imageY, imageWidth, imageHeight, options.cornerRadius * (width / 720))
      context.fill()
      context.restore()
    }
    if (template.layout === 'polaroid') {
      context.fillStyle = template.ink
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.font = `italic ${Math.max(8, Math.round(width * 0.018))}px cursive`
      context.fillText(options.caption.slice(0, 24) || 'A moment to keep', rect.x + rect.width / 2, rect.y + rect.height * 0.87, rect.width * 0.84)
    }
    context.restore()
  }

  if (template.layout === 'film') {
    context.fillStyle = template.accent
    for (let y = contentTop; y < contentBottom; y += width * 0.065) {
      context.fillRect(width * 0.075, y, width * 0.035, width * 0.025)
      context.fillRect(width * 0.89, y, width * 0.035, width * 0.025)
    }
  }

  const decorations = [...template.decorations, ...options.decorations]
  decorations.filter((item) => item.layer === 'under-text').forEach((item) => drawSticker(context, item, width, height))
  drawText(context, template, options, width, height, height - footerHeight)
  if (options.flowers) {
    for (const x of [width * 0.13, width * 0.87]) {
      context.fillStyle = template.accent
      context.font = `${Math.max(12, Math.round(width * 0.035))}px serif`
      context.textAlign = 'center'
      context.fillText('✿', x, height - footerHeight * 0.88)
    }
  }
  decorations.filter((item) => item.layer === 'over-text').forEach((item) => drawSticker(context, item, width, height))
  drawTexture(context, width, height, options.texture === 'none' ? template.texture : options.texture)
  return canvas
}
