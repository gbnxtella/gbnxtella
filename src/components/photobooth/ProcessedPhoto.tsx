'use client'

import { useEffect, useRef } from 'react'
import { createFilterProcessor, ORIGINAL_FILTER_ID } from '@/lib/photobooth/filters'
import { getPhotoRenderSource } from '@/lib/photobooth/photo-render-source'
import type { StripPhoto } from '@/lib/photobooth/strip'

type ProcessedPhotoProps = {
  photo: StripPhoto
  alt: string
  className?: string
}

export function ProcessedPhoto({ photo, alt, className = '' }: ProcessedPhotoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let disposed = false
    const image = new Image()
    const isAdvanced = photo.processingType === 'advanced'
    image.onload = () => {
      if (disposed || !canvasRef.current) return
      createFilterProcessor().render(
        image,
        canvasRef.current,
        isAdvanced ? ORIGINAL_FILTER_ID : photo.filterId,
        isAdvanced ? 0 : photo.intensity,
        540,
        41,
        photo.adjustments,
      )
    }
    image.onerror = () => {
      const canvas = canvasRef.current
      if (!disposed && canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    }
    image.src = getPhotoRenderSource(photo)
    return () => { disposed = true }
  }, [photo])

  return <canvas ref={canvasRef} role="img" aria-label={alt} className={className} />
}
