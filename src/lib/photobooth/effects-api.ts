import { PHOTO_PROCESSING_CONSENT_HEADER } from './processing-consent'

export type PhotoEffectCapability = {
  id: string
  name: string
  category: string
  description: string
  processingType: 'advanced'
  available: boolean
  unavailableReason?: string
}

export type PhotoEffectsCatalog = {
  effects: PhotoEffectCapability[]
  unavailableEffects: PhotoEffectCapability[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isCapability(value: unknown): value is PhotoEffectCapability {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.category === 'string' &&
    typeof value.description === 'string' &&
    value.processingType === 'advanced' &&
    typeof value.available === 'boolean' &&
    (value.unavailableReason === undefined || typeof value.unavailableReason === 'string')
}

async function getErrorMessage(response: Response, operation: string): Promise<string> {
  const contentType = response.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    const body: unknown = await response.json()
    if (isRecord(body) && isRecord(body.error) && typeof body.error.message === 'string') {
      return body.error.message
    }
    if (isRecord(body) && typeof body.error === 'string') return body.error
  }
  return `${operation} failed with status ${response.status}.`
}

export async function isPhotoEffectsServiceAvailable(signal?: AbortSignal): Promise<boolean> {
  const response = await fetch('/api/photobooth/effects/health', { cache: 'no-store', signal })
  return response.ok
}

export async function getPhotoEffectsCatalog(signal?: AbortSignal): Promise<PhotoEffectsCatalog> {
  const response = await fetch('/api/photobooth/effects/effects', { cache: 'no-store', signal })
  if (!response.ok) throw new Error(await getErrorMessage(response, 'Loading photo effects'))

  const body: unknown = await response.json()
  if (!isRecord(body) || !Array.isArray(body.effects) || !Array.isArray(body.unavailableEffects)) {
    throw new Error('The photo-effects service returned an invalid catalog.')
  }

  const effects = body.effects.filter(isCapability)
  const unavailableEffects = body.unavailableEffects.filter(isCapability)
  if (effects.length !== body.effects.length || unavailableEffects.length !== body.unavailableEffects.length) {
    throw new Error('The photo-effects service returned incomplete effect details.')
  }
  return { effects, unavailableEffects }
}

export async function processCapturedPhoto(
  dataUrl: string,
  effectId: string,
  intensity: number,
  hasProcessingConsent: boolean,
  signal?: AbortSignal,
): Promise<string> {
  if (!hasProcessingConsent) {
    throw new Error('Allow photo processing before using an advanced effect.')
  }

  const image = await fetch(dataUrl, { signal }).then((response) => response.blob())
  const formData = new FormData()
  formData.append('image', image, 'capture.jpg')
  formData.append('effect_id', effectId)
  formData.append('intensity', String(intensity))

  const response = await fetch('/api/photobooth/effects/process', {
    method: 'POST',
    body: formData,
    cache: 'no-store',
    headers: { [PHOTO_PROCESSING_CONSENT_HEADER]: 'true' },
    signal,
  })

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, 'Photo processing'))
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.startsWith('image/')) {
    throw new Error('Photo processing returned an unsupported image format.')
  }

  const processedImage = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('The processed photo could not be read.'))
    }
    reader.onerror = () => reject(new Error('The processed photo could not be read.'))
    reader.readAsDataURL(processedImage)
  })
}
