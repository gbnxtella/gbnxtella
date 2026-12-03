export type FilterCategory =
  | 'Classic'
  | 'Vintage'
  | 'Retro'
  | 'Cinematic'
  | 'Black & White'
  | 'Color Effects'
  | 'Dreamy'
  | 'Distortion'
  | 'Artistic'
  | 'TikTok-inspired'
  | 'Advanced'

type FilterStyle =
  | 'Vintage'
  | 'Beauty'
  | 'Retro'
  | 'Romantic'
  | 'Aesthetic'
  | 'Professional'
  | 'Black & White'
  | 'Color'
  | 'Creative'

export type FilterEffect =
  | 'flip-x'
  | 'flip-y'
  | 'fisheye'
  | 'blur'
  | 'motion-blur'
  | 'double-exposure'
  | 'chromatic'
  | 'pixelate'
  | 'sketch'
  | 'cartoon'
  | 'dream-blur'
  | 'glow'
  | 'neon'
  | 'kaleidoscope'
  | 'vhs'
  | 'glitch'
  | 'grain'
  | 'dust'
  | 'light-leak'
  | 'film-burn'
  | 'sparkle'
  | 'vignette'
  | 'duotone'

export type FilterPreset = {
  id: string
  name: string
  category: FilterCategory
  description?: string
  processingType?: 'realtime' | 'advanced'
  advancedEffectId?: string
  available?: boolean
  unavailableReason?: string
  brightness: number
  contrast: number
  saturation: number
  sepia: number
  hue: number
  tint: string
  tintAmount: number
  vignette: number
  grain: number
  effect?: FilterEffect
}

export type PhotoAdjustments = {
  brightness: number
  contrast: number
  saturation: number
  warmth: number
  blur: number
  vignette: number
}

export const DEFAULT_PHOTO_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  blur: 0,
  vignette: 0,
}

const groups: ReadonlyArray<{
  category: FilterCategory
  style: FilterStyle
  names: readonly string[]
}> = [
  {
    category: 'TikTok-inspired',
    style: 'Beauty',
    names: [
      'Natural Glow', 'Soft Skin', 'Peach Glow', 'Porcelain',
      'Warm Portrait', 'Rosy Portrait', 'Soft Highlights', 'Airbrushed',
      'Silver Moon', 'Velvet Rose', 'Champagne Glow', 'Plum Haze',
      'Midnight Teal', 'Amber Noir', 'Icy Blue', 'Olive Film',
      'Candy Pop', 'Retro Candy', 'Soft Editorial', 'Luminous Portrait',
    ],
  },
  {
    category: 'Retro',
    style: 'Retro',
    names: [
      'Disposable Retro', 'Instant Film', 'Camcorder 90s', 'Digital 2000',
      'Dusty Weekend', 'Home Movie',
    ],
  },
  {
    category: 'Classic',
    style: 'Vintage',
    names: [
      'Vintage Film', 'Kodak Film', 'Fujifilm Film', 'Polaroid',
      'Classic Cinema', 'Analog Memories',
    ],
  },
  {
    category: 'Vintage',
    style: 'Vintage',
    names: [
      '1970s Retro', '1990s Disposable Camera', 'Retro Flash',
      'Film Burn', 'Nostalgic Summer',
      'Kodak Warm', 'Fujifilm Classic',
    ],
  },
  {
    category: 'Dreamy',
    style: 'Romantic',
    names: [
      'Romantic Glow', 'Soft Focus', 'Pink Romance', 'Rose Gold',
      'Lavender Dream', 'Emerald Dream', 'Golden Hour', 'Sunset Glow',
      'Soft Pastel', 'Cloud Nine', 'Magical Sparkle', 'Cherry Blossom',
    ],
  },
  {
    category: 'Cinematic',
    style: 'Professional',
    names: [
      'Portrait', 'Studio Light', 'Natural Light', 'Cinematic',
      'Film Noir', 'High Contrast', 'Low Contrast', 'Moody',
      'Bright and Airy', 'Professional Warm', 'Professional Cool',
    ],
  },
  {
    category: 'Black & White',
    style: 'Black & White',
    names: [
      'Classic B&W', 'Vintage B&W', 'Soft Monochrome', 'Matte Black', 'Darkroom',
      'Newspaper', 'Silver Film', 'Dramatic Portrait',
    ],
  },
  {
    category: 'Color Effects',
    style: 'Color',
    names: [
      'Sepia', 'Invert', 'Red Tint', 'Blue Tint',
      'Green Tint', 'Purple Tint', 'Cyan', 'Magenta', 'Pastel',
      'Saturated', 'Desaturated', 'Duotone', 'Cinematic Teal', 'Color Pop',
    ],
  },
  {
    category: 'Distortion',
    style: 'Creative',
    names: [
      'Mirror', 'Vertical Flip', 'Fish Eye', 'Chromatic Aberration',
      'Pixelate', 'Kaleidoscope', 'Glitch',
    ],
  },
  {
    category: 'Artistic',
    style: 'Creative',
    names: [
      'Soft Blur', 'Vignette', 'Motion Blur', 'Double Exposure',
      'Sketch', 'Cartoon-style Effect', 'Dream Blur', 'Glow', 'Neon',
    ],
  },
]

const palette: Record<FilterStyle, readonly string[]> = {
  Vintage: ['#b77842', '#e1a45c', '#76533d', '#c17b57', '#e6bf82'],
  Beauty: ['#f1d4c3', '#efb7ac', '#df9a9a', '#f6decf', '#d9bc9d'],
  Retro: ['#d49b5b', '#8bb3bd', '#cf8c5a', '#b2a27f', '#e4c78f'],
  Romantic: ['#ef9cab', '#dca48b', '#a88aca', '#e9c2ce', '#efd39a'],
  Aesthetic: ['#ef9cab', '#dca48b', '#a88aca', '#e9c2ce', '#efd39a'],
  Professional: ['#d3b58b', '#8ca6b1', '#a7b3a0', '#ce9874', '#d6c6a9'],
  'Black & White': ['#b4b1ad', '#dedbd6', '#7b7774'],
  Color: ['#f04c48', '#3192d1', '#44a66b', '#8455bb', '#ec77a8', '#e39a32'],
  Creative: ['#4c174c', '#e2c76e', '#e34057', '#29bbaf', '#2c3c82'],
}

const namedTints: Record<string, string> = {
  Warm: '#e69557',
  Cool: '#5c8fb5',
  'Red Tint': '#dc4d4d',
  'Blue Tint': '#428ac0',
  'Green Tint': '#47a56e',
  'Purple Tint': '#855bb2',
  'Emerald Tint': '#198665',
  'Pink Tint': '#e78ca7',
  'Orange Tint': '#ed8a3d',
  'Yellow Tint': '#e2c452',
  Cyan: '#40bfc1',
  Magenta: '#d7459a',
  Sepia: '#9b6b3f',
  'Sepia Classic': '#9b6b3f',
  'Rose Gold': '#c78980',
  'Pink Romance': '#e891a8',
  'Lavender Dream': '#aa91ca',
  'Purple Haze': '#805eaa',
  'Emerald Dream': '#4a9a75',
  'Golden Hour': '#dfa85a',
  'Sunset Glow': '#e9865a',
  Blush: '#e69aaa',
  'Cherry Blossom': '#e7a3b8',
  'Rosy Glow': '#d27f94',
  'Professional Warm': '#ca9675',
  'Professional Cool': '#87a6b0',
  '90s Film': '#d49b5b',
  '2000s Digital Camera': '#8bb3bd',
  'Disposable Camera': '#cf8c5a',
  'Kodak Warm': '#d88b47',
  'Fujifilm Classic': '#83a99b',
  'Film Flash': '#f4c47d',
  'Soft Girl': '#e7a9c2',
  Coquette: '#d887aa',
  'Dreamy Pink': '#e990b0',
  Lavender: '#aa91ca',
  'Emerald Glow': '#3b9b75',
  'Warm Sunset': '#e9865a',
  'Angelic Glow': '#f4d8c0',
  'Romantic Bloom': '#d98da6',
  'Vintage Rose': '#b6757d',
  'Cloudy Dream': '#a8bdd2',
  'Creamy Neutral': '#d7c6ae',
  'Warm Beige': '#c5a27f',
  'Golden Tint': '#d9a64e',
  'Cinematic Teal': '#318b89',
  'Color Pop': '#e34b6e',
}

const specialEffects: Record<string, FilterEffect> = {
  'Disposable Retro': 'grain',
  'Instant Film': 'light-leak',
  'Camcorder 90s': 'vhs',
  'VHS Nostalgia': 'vhs',
  'Digital 2000': 'chromatic',
  'Flash Film': 'light-leak',
  'Dusty Weekend': 'dust',
  'Super 8': 'grain',
  '1990s Disposable Camera': 'grain',
  '90s Film': 'grain',
  'Disposable Camera': 'grain',
  '2000s Digital Camera': 'chromatic',
  'Vintage Analog': 'dust',
  'Old Film': 'dust',
  'Old Photograph': 'dust',
  'Dusty Film': 'dust',
  'Light Leak': 'light-leak',
  'Film Burn': 'film-burn',
  'Film Flash': 'light-leak',
  'Grainy Film': 'grain',
  'Film Grain': 'grain',
  'Magical Sparkle': 'sparkle',
  'Dream Glow': 'glow',
  'Neon Glow': 'neon',
  'Film Noir': 'vignette',
  'Dark and Moody': 'vignette',
  'Vignette': 'vignette',
  'Mirror': 'flip-x',
  'Horizontal Flip': 'flip-x',
  'Vertical Flip': 'flip-y',
  'Fish Eye': 'fisheye',
  'Soft Blur': 'blur',
  'Gaussian Blur': 'blur',
  'Motion Blur': 'motion-blur',
  'Double Exposure': 'double-exposure',
  'Chromatic Aberration': 'chromatic',
  'RGB Split': 'chromatic',
  'Pixelate': 'pixelate',
  'Sketch': 'sketch',
  'Cartoon-style Effect': 'cartoon',
  'Dream Blur': 'dream-blur',
  'Glow': 'glow',
  'Neon': 'neon',
  'Kaleidoscope': 'kaleidoscope',
  'Retro VHS': 'vhs',
  VHS: 'vhs',
  'Glitch': 'glitch',
  'Duotone': 'duotone',
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function makePreset(category: FilterCategory, style: FilterStyle, name: string, index: number, groupIndex: number): FilterPreset {
  const key = name.toLowerCase()
  const colorList = palette[style]
  const tint = namedTints[name] ?? colorList[(index * 2 + groupIndex) % colorList.length]
  const vintage = style === 'Vintage'
  const beauty = style === 'Beauty'
  const retro = style === 'Retro'
  const romantic = style === 'Romantic'
  const aesthetic = style === 'Aesthetic'
  const professional = style === 'Professional' || style === 'Black & White'
  const color = style === 'Color'
  const creative = style === 'Creative'

  let brightness = 0.88 + ((index * 7 + groupIndex * 3) % 20) * 0.014
  let contrast = 0.84 + ((index * 11 + groupIndex * 5) % 20) * 0.021
  let saturation = 0.58 + ((index * 13 + groupIndex * 7) % 20) * 0.067
  let sepia = vintage ? 0.12 + (index % 7) * 0.075 : 0
  let hue = (index * 37 + groupIndex * 19) % 360
  let tintAmount = 0.055 + ((index * 3 + groupIndex) % 9) * 0.012
  let vignette = vintage ? 0.1 + (index % 4) * 0.07 : 0
  let grain = vintage ? 0.045 + (index % 4) * 0.018 : 0

  if (beauty) {
    brightness = 1.06 + (index % 5) * 0.018
    contrast = 0.82 + (index % 4) * 0.025
    saturation = 0.82 + (index % 5) * 0.05
    sepia = index % 3 === 0 ? 0.06 : 0
    hue = [348, 16, 26, 338, 5, 18, 342, 38, 330, 350][index % 10]
    tintAmount = 0.09 + (index % 4) * 0.018
  } else if (retro) {
    brightness = 0.96 + (index % 5) * 0.025
    contrast = 0.88 + (index % 6) * 0.035
    saturation = 0.72 + (index % 5) * 0.07
    sepia = 0.12 + (index % 4) * 0.04
    hue = [24, 195, 38, 312, 172, 32, 18, 45, 12, 205][index % 10]
    tintAmount = 0.08 + (index % 4) * 0.015
    vignette = index % 3 === 0 ? 0.18 : 0.08
    grain = 0.08 + (index % 4) * 0.025
  } else if (romantic) {
    brightness = 1.02 + (index % 6) * 0.035
    contrast = 0.86 + (index % 5) * 0.035
    saturation = 0.72 + (index % 7) * 0.095
    sepia = index % 4 === 0 ? 0.12 : 0.025
    hue = [345, 326, 16, 286, 8, 262, 275, 118, 35, 18, 336, 50, 338, 205, 292, 320, 346, 8, 348, 4][index]
    tintAmount = 0.08 + (index % 5) * 0.018
  } else if (aesthetic) {
    brightness = 1.05 + (index % 5) * 0.025
    contrast = 0.88 + (index % 4) * 0.035
    saturation = 0.78 + (index % 5) * 0.06
    sepia = 0.02
    hue = [345, 326, 16, 286, 118, 35, 50, 338, 348, 205, 292, 8][index % 12]
    tintAmount = 0.1 + (index % 4) * 0.02
  } else if (professional) {
    brightness = 0.91 + (index % 7) * 0.034
    contrast = 0.91 + (index % 6) * 0.042
    saturation = 0.62 + (index % 8) * 0.082
    sepia = index === 17 ? 0.16 : 0
    hue = (index * 11) % 40
    tintAmount = 0.025 + (index % 4) * 0.012
    vignette = index === 4 || index === 11 || index === 16 ? 0.26 : 0
  } else if (color) {
    brightness = 0.94 + (index % 5) * 0.035
    contrast = 0.9 + (index % 6) * 0.045
    saturation = index === 17 ? 1.72 : index === 18 ? 0.42 : 0.82 + (index % 7) * 0.11
    sepia = key === 'sepia' ? 0.86 : 0
    hue = (index * 29 + 10) % 360
    tintAmount = 0.11 + (index % 4) * 0.025
  } else if (creative) {
    brightness = 0.9 + (index % 6) * 0.038
    contrast = 0.94 + (index % 5) * 0.065
    saturation = 0.78 + (index % 6) * 0.1
    hue = (index * 23) % 360
    tintAmount = 0.045 + (index % 5) * 0.017
  }

  if (key.includes('grayscale') || key.includes('black and white') || key.includes('monochrome') || key.includes('b&w') || key === 'film noir') {
    saturation = 0
    tintAmount = 0
  }
  if (style === 'Black & White' || key.includes('b&w') || key === 'darkroom' || key === 'newspaper' || key === 'silver film') {
    saturation = 0
    tintAmount = 0
    hue = 0
    if (key === 'classic b&w' || key === 'dramatic portrait' || key === 'newspaper' || key === 'film noir') contrast = 1.48
    if (key === 'soft monochrome' || key === 'matte black') contrast = 0.78
    if (key === 'vintage b&w' || key === 'silver film') sepia = 0.08
  }
  if (key === 'invert') {
    brightness = 1
    contrast = 1
    saturation = 1
    sepia = 0
    hue = 0
    tintAmount = 0
  }
  if (key === 'high contrast' || key === 'dramatic') contrast = 1.48
  if (key === 'low contrast' || key === 'matte') contrast = 0.72
  if (key === 'warm' || key.includes('warm')) sepia = Math.max(sepia, 0.24)
  if (key === 'cool' || key.includes('cool')) hue = 0
  if (key === 'warm' || key === 'sepia' || key === 'sepia classic') hue = 0
  if (key === 'sepia classic') sepia = 0.78
  if (key === 'sepia') sepia = 0.82
  if (namedTints[name] && color) hue = 0
  if (key === 'bright and airy' || key === 'cloud nine') brightness = 1.23
  if (key === '90s film' || key === 'vintage analog' || key === 'old film') {
    sepia = Math.max(sepia, 0.2)
    contrast = 0.92
    grain = Math.max(grain, 0.13)
  }
  if (key === 'kodak warm' || key === 'warm sunset' || key === 'golden tint' || key === 'golden hour') {
    brightness = 1.08
    saturation = 1.12
    sepia = 0.18
    tintAmount = 0.12
  }
  if (key === 'fujifilm classic' || key === 'emerald glow' || key === 'cinematic teal') {
    saturation = 0.9
    contrast = 1.08
    tintAmount = 0.1
  }
  if (key === 'soft girl' || key === 'coquette' || key === 'dreamy pink' || key === 'romantic bloom' || key === 'vintage rose') {
    brightness = 1.1
    contrast = 0.92
    saturation = 0.92
    tintAmount = 0.12
  }
  if (key === 'faded' || key === 'faded film' || key === 'matte black') {
    contrast = 0.76
    saturation *= 0.72
    brightness = 1.04
  }
  if (key === 'color pop') {
    saturation = 1.65
    contrast = 1.18
  }
  return {
    id: slug(name),
    name,
    category,
    brightness,
    contrast,
    saturation,
    sepia,
    hue,
    tint,
    tintAmount,
    vignette,
    grain,
    effect: specialEffects[name] ?? (key === 'newspaper' ? 'grain' : undefined),
  }
}

export const FILTER_CATEGORIES: readonly FilterCategory[] = [...new Set(groups.map(({ category }) => category))]

const filterIds = new Set<string>()
export const FILTERS: readonly FilterPreset[] = groups.flatMap(({ category, style, names }, groupIndex) =>
  names.flatMap((name, index) => {
    const id = slug(name)
    if (filterIds.has(id)) return []
    filterIds.add(id)
    return [makePreset(category, style, name, index, groupIndex)]
  }),
)

export const ADVANCED_FILTERS: readonly FilterPreset[] = [
  {
    id: 'portrait-enhance',
    name: 'Portrait Enhance',
    category: 'Advanced',
    description: 'Denoising, restrained local contrast, and edge-aware sharpening after capture.',
    processingType: 'advanced',
    advancedEffectId: 'portrait-enhance',
    available: false,
    unavailableReason: 'Server image processing is disabled; this effect is not available in local-only mode.',
    brightness: 1,
    contrast: 1,
    saturation: 1,
    sepia: 0,
    hue: 0,
    tint: '#ffffff',
    tintAmount: 0,
    vignette: 0,
    grain: 0,
  },
  {
    id: 'skin-smooth',
    name: 'Skin Smooth',
    category: 'Advanced',
    description: 'Softens detected facial skin while protecting eyes and mouth; applied after capture.',
    processingType: 'advanced',
    advancedEffectId: 'skin-smooth',
    available: false,
    unavailableReason: 'Server image processing is disabled; this effect is not available in local-only mode.',
    brightness: 1,
    contrast: 1,
    saturation: 1,
    sepia: 0,
    hue: 0,
    tint: '#ffffff',
    tintAmount: 0,
    vignette: 0,
    grain: 0,
  },
  {
    id: 'face-lighting',
    name: 'Face Lighting',
    category: 'Advanced',
    description: 'Lifts shadows inside a detected face mask after capture.',
    processingType: 'advanced',
    advancedEffectId: 'face-lighting',
    available: false,
    unavailableReason: 'Server image processing is disabled; this effect is not available in local-only mode.',
    brightness: 1,
    contrast: 1,
    saturation: 1,
    sepia: 0,
    hue: 0,
    tint: '#ffffff',
    tintAmount: 0,
    vignette: 0,
    grain: 0,
  },
]

export const FILTER_CATALOG: readonly FilterPreset[] = [...FILTERS, ...ADVANCED_FILTERS]

export const ORIGINAL_FILTER_ID = 'original'
export const FILTER_COUNT = FILTERS.length

type LocalFilterCategory = Exclude<FilterCategory, 'Advanced'>
export type FilterCategoryOption = 'All' | LocalFilterCategory | 'Favorites' | 'Recent'

export const FILTER_CATEGORY_OPTIONS: readonly FilterCategoryOption[] = [
  'All',
  ...FILTER_CATEGORIES.filter((category): category is LocalFilterCategory => category !== 'Advanced'),
  'Favorites',
  'Recent',
]

const DOCK_FILTER_IDS = [ORIGINAL_FILTER_ID, ...FILTERS.map((filter) => filter.id)]

export function getAdjacentFilterId(currentFilterId: string, direction: -1 | 1): string {
  const currentIndex = DOCK_FILTER_IDS.indexOf(currentFilterId)
  if (currentIndex < 0) {
    return direction === 1
      ? DOCK_FILTER_IDS[1] ?? ORIGINAL_FILTER_ID
      : DOCK_FILTER_IDS[DOCK_FILTER_IDS.length - 1] ?? ORIGINAL_FILTER_ID
  }

  const nextIndex = (currentIndex + direction + DOCK_FILTER_IDS.length) % DOCK_FILTER_IDS.length
  return DOCK_FILTER_IDS[nextIndex] ?? ORIGINAL_FILTER_ID
}

export function getFilter(filterId: string): FilterPreset | undefined {
  return FILTERS.find((filter) => filter.id === filterId)
}

export function getFilterCss(filter: FilterPreset): string {
  const parts = [
    `brightness(${filter.brightness})`,
    `contrast(${filter.contrast})`,
    `saturate(${filter.saturation})`,
    `sepia(${filter.sepia})`,
    `hue-rotate(${filter.hue}deg)`,
  ]
  if (filter.id === 'invert') parts.push('invert(1)')
  return parts.join(' ')
}

function sizeOf(source: CanvasImageSource): { width: number; height: number } {
  const dimensions = source as unknown as {
    videoWidth?: number
    videoHeight?: number
    naturalWidth?: number
    naturalHeight?: number
    width?: number
    height?: number
  }
  return {
    width: dimensions.videoWidth || dimensions.naturalWidth || dimensions.width || 0,
    height: dimensions.videoHeight || dimensions.naturalHeight || dimensions.height || 0,
  }
}

function drawBase(
  context: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  recipe: FilterPreset,
): void {
  const { width, height } = source
  context.save()
  context.filter = getFilterCss(recipe)
  if (recipe.effect === 'flip-x') {
    context.translate(width, 0)
    context.scale(-1, 1)
  } else if (recipe.effect === 'flip-y') {
    context.translate(0, height)
    context.scale(1, -1)
  }
  context.drawImage(source, 0, 0)
  context.restore()
}

function colorize(context: CanvasRenderingContext2D, recipe: FilterPreset): void {
  context.save()
  context.globalCompositeOperation = recipe.category === 'Color Effects' ? 'color' : 'soft-light'
  context.globalAlpha = recipe.tintAmount
  context.fillStyle = recipe.tint
  context.fillRect(0, 0, context.canvas.width, context.canvas.height)
  context.restore()
}

function addVignette(context: CanvasRenderingContext2D, amount: number): void {
  const { width, height } = context.canvas
  const radius = Math.max(width, height) * 0.72
  const gradient = context.createRadialGradient(width * 0.5, height * 0.46, radius * 0.12, width * 0.5, height * 0.46, radius)
  gradient.addColorStop(0, 'rgba(0,0,0,0)')
  gradient.addColorStop(0.68, `rgba(27,16,27,${amount * 0.25})`)
  gradient.addColorStop(1, `rgba(23,12,25,${amount})`)
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
}

function seededNoise(context: CanvasRenderingContext2D, strength: number, seed: number): void {
  const { width, height } = context.canvas
  const noise = document.createElement('canvas')
  noise.width = 180
  noise.height = 180
  const noiseContext = noise.getContext('2d')
  if (!noiseContext) return
  const image = noiseContext.createImageData(noise.width, noise.height)
  let value = seed || 1
  for (let index = 0; index < image.data.length; index += 4) {
    value = (value * 1664525 + 1013904223) >>> 0
    const shade = value % 2 ? 255 : 0
    image.data[index] = shade
    image.data[index + 1] = shade
    image.data[index + 2] = shade
    image.data[index + 3] = 255
  }
  noiseContext.putImageData(image, 0, 0)
  context.save()
  context.globalAlpha = strength
  context.globalCompositeOperation = 'soft-light'
  context.fillStyle = context.createPattern(noise, 'repeat') || '#fff'
  context.fillRect(0, 0, width, height)
  context.restore()
}

function addDust(context: CanvasRenderingContext2D, seed: number): void {
  const { width, height } = context.canvas
  let value = seed || 1
  const random = () => {
    value = (value * 1103515245 + 12345) & 0x7fffffff
    return value / 0x7fffffff
  }
  context.save()
  context.fillStyle = 'rgba(255,239,206,.48)'
  context.strokeStyle = 'rgba(255,241,211,.34)'
  for (let index = 0; index < Math.max(12, Math.round(width / 40)); index += 1) {
    context.beginPath()
    context.arc(random() * width, random() * height, 0.7 + random() * 1.7, 0, Math.PI * 2)
    context.fill()
  }
  context.lineWidth = Math.max(1, width / 900)
  for (let index = 0; index < 3; index += 1) {
    const x = random() * width
    const y = random() * height
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(x + (random() - 0.5) * width * 0.08, y + height * (0.04 + random() * 0.12))
    context.stroke()
  }
  context.restore()
}

function addLeak(context: CanvasRenderingContext2D, burn = false): void {
  const { width, height } = context.canvas
  const gradient = context.createRadialGradient(width * 0.08, height * 0.12, 0, width * 0.12, height * 0.18, Math.max(width, height) * 0.8)
  gradient.addColorStop(0, burn ? 'rgba(255,221,134,.8)' : 'rgba(255,228,175,.56)')
  gradient.addColorStop(0.28, burn ? 'rgba(246,102,38,.44)' : 'rgba(255,152,91,.2)')
  gradient.addColorStop(1, 'rgba(255,109,91,0)')
  context.save()
  context.globalCompositeOperation = 'screen'
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
  context.restore()
}

function applyPixelEffect(context: CanvasRenderingContext2D, effect: FilterEffect, seed: number): void {
  const { width, height } = context.canvas
  const image = context.getImageData(0, 0, width, height)
  const source = new Uint8ClampedArray(image.data)
  const data = image.data

  if (effect === 'fisheye' || effect === 'kaleidoscope') {
    const output = new Uint8ClampedArray(data.length)
    const halfWidth = width / 2
    const halfHeight = height / 2
    const radiusMax = Math.sqrt(halfWidth ** 2 + halfHeight ** 2)
    const segments = 8
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const dx = (x - halfWidth) / halfWidth
        const dy = (y - halfHeight) / halfHeight
        const radius = Math.sqrt(dx * dx + dy * dy)
        const angle = Math.atan2(dy, dx)
        let sourceX: number
        let sourceY: number
        if (effect === 'fisheye') {
          const factor = 1 + radius * radius * 0.28
          sourceX = halfWidth + dx * factor * halfWidth
          sourceY = halfHeight + dy * factor * halfHeight
        } else {
          const sector = (Math.PI * 2) / segments
          const folded = Math.abs(((angle + sector / 2) % sector) - sector / 2)
          sourceX = halfWidth + Math.cos(folded) * radius * radiusMax
          sourceY = halfHeight + Math.sin(folded) * radius * radiusMax
        }
        sourceX = Math.max(0, Math.min(width - 1, Math.round(sourceX)))
        sourceY = Math.max(0, Math.min(height - 1, Math.round(sourceY)))
        const from = (sourceY * width + sourceX) * 4
        const to = (y * width + x) * 4
        output[to] = source[from]
        output[to + 1] = source[from + 1]
        output[to + 2] = source[from + 2]
        output[to + 3] = source[from + 3]
      }
    }
    image.data.set(output)
  } else if (effect === 'duotone') {
    for (let index = 0; index < data.length; index += 4) {
      const luminance = (source[index] * 0.299 + source[index + 1] * 0.587 + source[index + 2] * 0.114) / 255
      data[index] = 34 + luminance * 206
      data[index + 1] = 31 + luminance * 156
      data[index + 2] = 62 + luminance * 128
    }
  } else if (effect === 'sketch' || effect === 'cartoon') {
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const offset = (y * width + x) * 4
        const left = offset - 4
        const right = offset + 4
        const up = offset - width * 4
        const down = offset + width * 4
        const luminance = (index: number) => source[index] * 0.299 + source[index + 1] * 0.587 + source[index + 2] * 0.114
        const center = luminance(offset)
        const edge = Math.abs(luminance(left) - luminance(right)) + Math.abs(luminance(up) - luminance(down))
        if (effect === 'sketch') {
          const value = Math.max(0, Math.min(255, 255 - edge * 1.8))
          data[offset] = value
          data[offset + 1] = value
          data[offset + 2] = value
        } else {
          const value = Math.round(center / 48) * 48
          const ink = edge > 70 ? 0.34 : 1
          data[offset] = value * ink
          data[offset + 1] = value * ink
          data[offset + 2] = value * ink
        }
      }
    }
  } else if (effect === 'chromatic' || effect === 'glitch' || effect === 'vhs') {
    const shift = Math.max(2, Math.round(width * (effect === 'chromatic' ? 0.008 : 0.016)))
    for (let y = 0; y < height; y += 1) {
      const jitter = effect === 'glitch' && y % Math.max(9, Math.round(height / 18)) < 3
        ? Math.round(Math.sin(y * 13 + seed) * shift * 3)
        : effect === 'vhs' ? (y % 4 < 2 ? 1 : -1) * Math.max(1, shift >> 1) : 0
      for (let x = 0; x < width; x += 1) {
        const index = (y * width + x) * 4
        const redX = Math.max(0, Math.min(width - 1, x - shift + jitter))
        const blueX = Math.max(0, Math.min(width - 1, x + shift + jitter))
        data[index] = source[(y * width + redX) * 4]
        data[index + 2] = source[(y * width + blueX) * 4 + 2]
      }
    }
  }
  context.putImageData(image, 0, 0)
}

function applyEffect(context: CanvasRenderingContext2D, recipe: FilterPreset, seed: number): void {
  const { width, height } = context.canvas
  const effect = recipe.effect

  colorize(context, recipe)
  if (effect === 'vignette') addVignette(context, 0.42)
  else if (recipe.vignette > 0) addVignette(context, recipe.vignette)

  if (effect === 'grain') seededNoise(context, 0.2, seed)
  else if (recipe.grain > 0) seededNoise(context, recipe.grain, seed)
  if (effect === 'dust') addDust(context, seed)
  if (effect === 'light-leak') addLeak(context)
  if (effect === 'film-burn') addLeak(context, true)
  if (effect === 'sparkle') {
    context.save()
    context.fillStyle = 'rgba(255,248,207,.92)'
    for (let index = 0; index < 12; index += 1) {
      const x = ((index * 79 + seed * 31) % 997) / 997 * width
      const y = ((index * 43 + seed * 17) % 991) / 991 * height
      const radius = Math.max(2, Math.min(width, height) * (0.004 + (index % 3) * 0.002))
      context.beginPath()
      context.moveTo(x, y - radius * 2)
      context.lineTo(x + radius * 0.3, y - radius * 0.3)
      context.lineTo(x + radius * 2, y)
      context.lineTo(x + radius * 0.3, y + radius * 0.3)
      context.lineTo(x, y + radius * 2)
      context.lineTo(x - radius * 0.3, y + radius * 0.3)
      context.lineTo(x - radius * 2, y)
      context.lineTo(x - radius * 0.3, y - radius * 0.3)
      context.closePath()
      context.fill()
    }
    context.restore()
  }

  if (effect === 'blur' || effect === 'dream-blur' || effect === 'glow') {
    const temporary = document.createElement('canvas')
    temporary.width = width
    temporary.height = height
    const temporaryContext = temporary.getContext('2d')
    if (temporaryContext) {
      temporaryContext.filter = `blur(${Math.max(2, width * (effect === 'dream-blur' ? 0.016 : 0.01))}px)`
      temporaryContext.drawImage(context.canvas, 0, 0)
      context.save()
      context.globalAlpha = effect === 'blur' ? 0.46 : 0.64
      context.globalCompositeOperation = effect === 'blur' ? 'source-over' : 'screen'
      context.drawImage(temporary, 0, 0)
      context.restore()
    }
  }
  if (effect === 'motion-blur' || effect === 'double-exposure' || effect === 'neon') {
    const temporary = document.createElement('canvas')
    temporary.width = width
    temporary.height = height
    const temporaryContext = temporary.getContext('2d')
    if (temporaryContext) {
      temporaryContext.drawImage(context.canvas, 0, 0)
      context.save()
      context.globalAlpha = effect === 'double-exposure' ? 0.42 : effect === 'neon' ? 0.32 : 0.25
      context.globalCompositeOperation = effect === 'neon' ? 'screen' : 'source-over'
      context.drawImage(temporary, width * (effect === 'motion-blur' ? 0.012 : 0.018), 0)
      if (effect === 'double-exposure') context.drawImage(temporary, -width * 0.012, height * 0.012)
      context.restore()
    }
  }
  if (effect === 'pixelate') {
    const pixel = document.createElement('canvas')
    pixel.width = Math.max(24, Math.round(width / 32))
    pixel.height = Math.max(24, Math.round(height / 32))
    const pixelContext = pixel.getContext('2d')
    if (pixelContext) {
      pixelContext.drawImage(context.canvas, 0, 0, pixel.width, pixel.height)
      context.save()
      context.imageSmoothingEnabled = false
      context.drawImage(pixel, 0, 0, width, height)
      context.restore()
    }
  }
  if (effect === 'fisheye' || effect === 'kaleidoscope' || effect === 'duotone' || effect === 'sketch' || effect === 'cartoon' || effect === 'chromatic' || effect === 'glitch' || effect === 'vhs') {
    applyPixelEffect(context, effect, seed)
  }
  if (effect === 'vhs') {
    context.save()
    context.fillStyle = 'rgba(38,34,68,.16)'
    for (let y = 0; y < height; y += Math.max(3, Math.round(height / 90))) {
      context.fillRect(0, y, width, 1)
    }
    context.restore()
  }
}

export class FilterProcessor {
  private readonly original = document.createElement('canvas')
  private readonly processed = document.createElement('canvas')
  private readonly adjusted = document.createElement('canvas')

  render(
    source: CanvasImageSource,
    target: HTMLCanvasElement,
    filterId: string,
    intensity = 1,
    maxDimension = Number.POSITIVE_INFINITY,
    seed = 41,
    adjustments: PhotoAdjustments = DEFAULT_PHOTO_ADJUSTMENTS,
  ): void {
    const sourceSize = sizeOf(source)
    if (!sourceSize.width || !sourceSize.height) return
    const scale = Math.min(1, maxDimension / Math.max(sourceSize.width, sourceSize.height))
    const width = Math.max(1, Math.round(sourceSize.width * scale))
    const height = Math.max(1, Math.round(sourceSize.height * scale))
    for (const canvas of [this.original, this.processed, this.adjusted, target]) {
      if (canvas.width !== width) canvas.width = width
      if (canvas.height !== height) canvas.height = height
    }

    const originalContext = this.original.getContext('2d', { willReadFrequently: true })
    const processedContext = this.processed.getContext('2d', { willReadFrequently: true })
    const targetContext = target.getContext('2d')
    if (!originalContext || !processedContext || !targetContext) return
    originalContext.clearRect(0, 0, width, height)
    originalContext.drawImage(source, 0, 0, width, height)
    targetContext.clearRect(0, 0, width, height)

    const recipe = getFilter(filterId)
    const amount = Math.max(0, Math.min(1, intensity))
    if (!recipe || amount === 0) {
      targetContext.drawImage(this.original, 0, 0)
    } else {
      processedContext.clearRect(0, 0, width, height)
      drawBase(processedContext, this.original, recipe)
      applyEffect(processedContext, recipe, seed)
      targetContext.drawImage(this.original, 0, 0)
      targetContext.save()
      targetContext.globalAlpha = amount
      targetContext.drawImage(this.processed, 0, 0)
      targetContext.restore()
    }

    if (Object.values(adjustments).some((value) => value !== 0)) {
      const adjustedContext = this.adjusted.getContext('2d')
      if (!adjustedContext) return
      adjustedContext.clearRect(0, 0, width, height)
      adjustedContext.filter = [
        `brightness(${1 + Math.max(-100, Math.min(100, adjustments.brightness)) / 100})`,
        `contrast(${1 + Math.max(-100, Math.min(100, adjustments.contrast)) / 100})`,
        `saturate(${1 + Math.max(-100, Math.min(100, adjustments.saturation)) / 100})`,
        `blur(${Math.max(0, Math.min(12, adjustments.blur)) * Math.max(width, height) / 1000}px)`,
      ].join(' ')
      adjustedContext.drawImage(target, 0, 0)
      adjustedContext.filter = 'none'

      const warmth = Math.max(-100, Math.min(100, adjustments.warmth))
      if (warmth !== 0) {
        adjustedContext.save()
        adjustedContext.globalCompositeOperation = 'soft-light'
        adjustedContext.globalAlpha = Math.abs(warmth) / 350
        adjustedContext.fillStyle = warmth > 0 ? '#f08c42' : '#459bc9'
        adjustedContext.fillRect(0, 0, width, height)
        adjustedContext.restore()
      }
      if (adjustments.vignette > 0) {
        addVignette(adjustedContext, Math.min(100, adjustments.vignette) / 100 * 0.75)
      }
      targetContext.clearRect(0, 0, width, height)
      targetContext.drawImage(this.adjusted, 0, 0)
    }
  }
}

export function createFilterProcessor(): FilterProcessor {
  return new FilterProcessor()
}

export function createFilterSample(): string {
  const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#f8c5a5"/><stop offset="1" stop-color="#e8a4b8"/></linearGradient><linearGradient id="dress" x2="1" y2="1"><stop stop-color="#075b46"/><stop offset="1" stop-color="#35204f"/></linearGradient></defs><rect width="240" height="160" fill="url(#sky)"/><circle cx="190" cy="38" r="20" fill="#fff1bc"/><path d="M0 123Q57 80 114 121t126 0v39H0" fill="#73876a"/><path d="M91 158q7-36 22-52l-6-28q8-11 20 0l-4 28q17 19 25 52" fill="url(#dress)"/><circle cx="113" cy="69" r="12" fill="#f3c5a8"/><path d="M99 68q2-23 27-16l3 13q-13-7-30 3" fill="#4a2d42"/><path d="M36 160q16-49 32-76m-31 31q-9-24 0-31 12 5 1 31m-2 10q-17-16-9-23 14 2 9 23m126-14q15-24 30-28m-21 17q-2-18 7-20 8 8-7 20" fill="none" stroke="#fff0d4" stroke-width="3" stroke-linecap="round"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(artwork)}`
}
