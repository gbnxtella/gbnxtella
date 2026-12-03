export type PhotoEffectPrivacy = 'browser-local'

export type PhotoEffectImplementationStatus =
  | 'implemented'
  | 'approximation'
  | 'device-dependent'
  | 'unsupported'

export type PhotoEffectExecution =
  | 'canvas'
  | 'advanced-api'

export type PhotoEffectCapability = {
  id: string
  name: string
  category: string
  description: string
  processingType: 'realtime' | 'advanced'
  execution: PhotoEffectExecution
  privacy: PhotoEffectPrivacy
  implementationStatus: PhotoEffectImplementationStatus
  available: boolean
  unavailableReason?: string
  exportCompatible: boolean
  requiredCapabilities: readonly string[]
  rendererId?: string
}

export type PhotoEffectsCatalog = {
  effects: readonly PhotoEffectCapability[]
  unavailableEffects: readonly PhotoEffectCapability[]
}

export const UNSUPPORTED_ADVANCED_EFFECT_IDS = [
  'portrait-enhance',
  'skin-smooth',
  'face-lighting',
] as const

export const LOCAL_FACE_EFFECT_IDS = [
  'face-bunny-ears',
  'face-cat-ears',
  'face-crown',
  'face-dog-nose',
  'face-heart-glasses',
  'face-sparkles',
] as const

export const LOCAL_BACKGROUND_EFFECT_IDS = [
  'background-rose-studio',
  'background-lavender-studio',
  'background-soft-focus',
] as const

export const LOCAL_PHOTO_EFFECTS_CATALOG: PhotoEffectsCatalog = {
  effects: [
    {
      id: 'face-bunny-ears',
      name: 'Bunny Ears',
      category: 'Face Accessories',
      description: 'Draws face-attached bunny ears from browser-local face landmarks.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['face-landmarks'],
      rendererId: 'bunny-ears',
    },
    {
      id: 'face-cat-ears',
      name: 'Cat Ears',
      category: 'Face Accessories',
      description: 'Draws face-attached cat ears from browser-local face landmarks.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['face-landmarks'],
      rendererId: 'cat-ears',
    },
    {
      id: 'face-crown',
      name: 'Crown',
      category: 'Face Accessories',
      description: 'Draws a face-attached crown from browser-local face landmarks.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['face-landmarks'],
      rendererId: 'crown',
    },
    {
      id: 'face-dog-nose',
      name: 'Dog Nose',
      category: 'Face Accessories',
      description: 'Draws a face-attached nose and muzzle from browser-local face landmarks.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['face-landmarks'],
      rendererId: 'dog-nose',
    },
    {
      id: 'face-heart-glasses',
      name: 'Heart Glasses',
      category: 'Face Accessories',
      description: 'Draws face-attached heart glasses from browser-local face landmarks.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['face-landmarks'],
      rendererId: 'heart-glasses',
    },
    {
      id: 'face-sparkles',
      name: 'Sparkles',
      category: 'Face Accessories',
      description: 'Draws landmark-positioned sparkle decorations entirely in the browser.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['face-landmarks'],
      rendererId: 'sparkles',
    },
    {
      id: 'background-rose-studio',
      name: 'Rose Studio',
      category: 'Background',
      description: 'Composites a local rose studio background using a browser-local person mask.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['person-segmentation'],
      rendererId: 'background-rose-studio',
    },
    {
      id: 'background-lavender-studio',
      name: 'Lavender Studio',
      category: 'Background',
      description: 'Composites a local lavender studio background using a browser-local person mask.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['person-segmentation'],
      rendererId: 'background-lavender-studio',
    },
    {
      id: 'background-soft-focus',
      name: 'Soft Focus',
      category: 'Background',
      description: 'Blurred local background with browser-local person segmentation.',
      processingType: 'realtime',
      execution: 'canvas',
      privacy: 'browser-local',
      implementationStatus: 'device-dependent',
      available: true,
      exportCompatible: true,
      requiredCapabilities: ['person-segmentation'],
      rendererId: 'background-soft-focus',
    },
  ],
  unavailableEffects: [
    {
      id: 'portrait-enhance',
      name: 'Portrait Enhance',
      category: 'portrait',
      description: 'Server-side portrait enhancement is unavailable in local-only mode.',
      processingType: 'advanced',
      execution: 'advanced-api',
      privacy: 'browser-local',
      implementationStatus: 'unsupported',
      available: false,
      unavailableReason: 'Server image processing is disabled; this effect is not available in local-only mode.',
      exportCompatible: false,
      requiredCapabilities: [],
    },
    {
      id: 'skin-smooth',
      name: 'Skin Smooth',
      category: 'portrait',
      description: 'Server-side facial skin smoothing is unavailable in local-only mode.',
      processingType: 'advanced',
      execution: 'advanced-api',
      privacy: 'browser-local',
      implementationStatus: 'unsupported',
      available: false,
      unavailableReason: 'Server image processing is disabled; this effect is not available in local-only mode.',
      exportCompatible: false,
      requiredCapabilities: ['face-landmarks'],
    },
    {
      id: 'face-lighting',
      name: 'Face Lighting',
      category: 'portrait',
      description: 'Server-side facial lighting is unavailable in local-only mode.',
      processingType: 'advanced',
      execution: 'advanced-api',
      privacy: 'browser-local',
      implementationStatus: 'unsupported',
      available: false,
      unavailableReason: 'Server image processing is disabled; this effect is not available in local-only mode.',
      exportCompatible: false,
      requiredCapabilities: ['face-landmarks'],
    },
  ],
}
