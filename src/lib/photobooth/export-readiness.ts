export type PhotoExportState = {
  processingType?: 'realtime' | 'advanced'
  processingStatus?: 'pending' | 'complete' | 'error'
}

export function isPhotoReadyForExport(photo: PhotoExportState): boolean {
  return photo.processingType !== 'advanced' || photo.processingStatus === 'complete'
}
