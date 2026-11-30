export const PHOTO_PROCESSING_CONSENT_HEADER = 'X-Photo-Processing-Consent'

export function hasPhotoProcessingConsent(value: string | null): boolean {
  return value === 'true'
}
