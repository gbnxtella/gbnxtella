import { LOCAL_PHOTO_EFFECTS_CATALOG } from './effect-registry'
import type { PhotoEffectCapability, PhotoEffectsCatalog } from './effect-registry'

export type { PhotoEffectCapability, PhotoEffectsCatalog }

export async function isPhotoEffectsServiceAvailable(signal?: AbortSignal): Promise<boolean> {
  void signal
  return false
}

export async function getPhotoEffectsCatalog(signal?: AbortSignal): Promise<PhotoEffectsCatalog> {
  void signal
  return {
    effects: LOCAL_PHOTO_EFFECTS_CATALOG.effects.map((effect) => ({ ...effect })),
    unavailableEffects: LOCAL_PHOTO_EFFECTS_CATALOG.unavailableEffects.map((effect) => ({ ...effect })),
  }
}

export async function processCapturedPhoto(
  _dataUrl: string,
  _effectId: string,
  _intensity: number,
  _hasProcessingConsent: boolean,
  _signal?: AbortSignal,
): Promise<string> {
  throw new Error('Server photo processing is disabled. Only browser-local effects are available.')
}
