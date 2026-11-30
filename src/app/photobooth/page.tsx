'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Aperture,
  Camera,
  Check,
  CopyPlus,
  Download,
  Eye,
  EyeOff,
  Flower2,
  Grid2X2,
  Heart,
  ImagePlus,
  Images,
  Maximize2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  SwitchCamera,
  Timer,
  Trash2,
  X,
} from 'lucide-react'
import { Navigation } from '@/components/shared/Navigation'
import { FilterLibrary } from '@/components/photobooth/FilterLibrary'
import { ProcessedPhoto } from '@/components/photobooth/ProcessedPhoto'
import { StripComposer } from '@/components/photobooth/StripComposer'
import {
  DEFAULT_PHOTO_ADJUSTMENTS,
  FILTER_CATALOG,
  ORIGINAL_FILTER_ID,
  createFilterProcessor,
} from '@/lib/photobooth/filters'
import type { FilterCategory, PhotoAdjustments } from '@/lib/photobooth/filters'
import { processCapturedPhoto } from '@/lib/photobooth/effects-api'
import { STRIP_TEMPLATES } from '@/lib/photobooth/strip'
import type { StripPhoto } from '@/lib/photobooth/strip'
import { isPhotoReadyForExport } from '@/lib/photobooth/export-readiness'

type Photo = StripPhoto
type FacingMode = 'user' | 'environment'
type ModalName = 'camera' | 'filters' | 'collection' | 'editor' | null
type PreviewRatio = 'preview' | '4:3' | '16:9' | '1:1'
type ProcessingFilter = {
  processingType?: 'realtime' | 'advanced'
  advancedEffectId?: string
}

const FAVORITES_KEY = 'ella-photobooth-favorites'
const RECENTS_KEY = 'ella-photobooth-recent-filters'
const MAX_PHOTOS = 12
const ADJUSTMENT_CONTROLS: ReadonlyArray<{
  key: keyof PhotoAdjustments
  label: string
  min: number
  max: number
  step: number
}> = [
  { key: 'brightness', label: 'Brightness', min: -50, max: 50, step: 1 },
  { key: 'contrast', label: 'Contrast', min: -50, max: 50, step: 1 },
  { key: 'saturation', label: 'Saturation', min: -50, max: 50, step: 1 },
  { key: 'warmth', label: 'Warmth', min: -100, max: 100, step: 1 },
  { key: 'blur', label: 'Blur', min: 0, max: 12, step: 0.1 },
  { key: 'vignette', label: 'Vignette', min: 0, max: 100, step: 1 },
]

function cameraErrorMessage(error: unknown, requestedMode: FacingMode): string {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera access was denied. Allow camera permission in your browser settings, then try again.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found. Connect a camera or choose another device.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The camera is busy or was interrupted. Close other camera apps and try again.'
  }
  if (name === 'OverconstrainedError' && requestedMode === 'environment') {
    return 'A rear-facing camera is not available on this device.'
  }
  if (name === 'SecurityError') {
    return 'Camera access needs a secure connection. Open this page over HTTPS or on localhost.'
  }
  if (name === 'AbortError') {
    return 'The camera request was interrupted. Please try again.'
  }
  return 'The camera could not be started. Check the connection and permissions, then try again.'
}

function loadImage(data: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('This saved photo could not be opened.'))
    image.src = data
  })
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function isAdvancedFilter(filter: unknown): boolean {
  return typeof filter === 'object' && filter !== null && (filter as ProcessingFilter).processingType === 'advanced'
}

function advancedEffectIdFor(filter: unknown): string | undefined {
  return isAdvancedFilter(filter) ? (filter as ProcessingFilter).advancedEffectId : undefined
}

function PhotoBoothModal({
  open,
  title,
  onClose,
  className = '',
  children,
}: {
  open: boolean
  title: string
  onClose: () => void
  className?: string
  children: ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panelRef.current?.focus()
    return () => previous?.focus()
  }, [open])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="presentation"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.18, ease: 'easeOut' }}
          className="fixed inset-0 z-[80] flex items-end justify-center bg-plum-900/75 p-0 backdrop-blur-sm md:items-center md:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose()
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: reduceMotion ? 0 : 0.22, ease: 'easeOut' }}
            className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[1.75rem] border border-gold-400/25 bg-[#24152f] shadow-[0_28px_90px_rgba(13,7,18,.55)] outline-none md:rounded-[1.75rem] ${className}`}
          >
            <div className="flex min-h-[4.25rem] items-center justify-between gap-4 border-b border-gold-400/15 px-5 md:px-6">
              <h2 className="font-serif text-2xl text-ivory-50">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold-400/25 text-lavender-300 transition hover:border-gold-400 hover:text-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default function PhotoBoothPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const stageCanvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ReturnType<typeof createFilterProcessor> | null>(null)
  const cameraRequestRef = useRef(0)
  const flashTimeoutRef = useRef<number | null>(null)
  const photoProcessingRef = useRef(new Map<string, AbortController>())
  const scheduledProcessingRef = useRef<{ photoId: string; timeoutId: number } | null>(null)

  const [cameraActive, setCameraActive] = useState(false)
  const [cameraBusy, setCameraBusy] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [facingMode, setFacingMode] = useState<FacingMode>('user')
  const [timerSeconds, setTimerSeconds] = useState<3 | 5 | 10>(3)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [flashEnabled, setFlashEnabled] = useState(false)
  const [flashVisible, setFlashVisible] = useState(false)
  const [showCompositionGrid, setShowCompositionGrid] = useState(false)
  const [previewDimensions, setPreviewDimensions] = useState({ width: 4, height: 3 })
  const previewDimensionsRef = useRef('')
  const [navigationVisible, setNavigationVisible] = useState(false)
  const [activeModal, setActiveModal] = useState<ModalName>(null)
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([])
  const [selectedCameraId, setSelectedCameraId] = useState('')
  const [mirrorPreview, setMirrorPreview] = useState(true)
  const [previewRatio, setPreviewRatio] = useState<PreviewRatio>('preview')
  const [stripTemplateId, setStripTemplateId] = useState('classic-vintage')
  const [cameraOverlay, setCameraOverlay] = useState<'none' | 'hearts' | 'sparkles' | 'flowers'>('none')
  const [burstRemaining, setBurstRemaining] = useState(0)

  const [selectedFilterId, setSelectedFilterId] = useState(ORIGINAL_FILTER_ID)
  const [intensity, setIntensity] = useState(100)
  const [adjustments, setAdjustments] = useState<PhotoAdjustments>(DEFAULT_PHOTO_ADJUSTMENTS)
  const [showOriginal, setShowOriginal] = useState(false)
  const [activeCategory, setActiveCategory] = useState<FilterCategory | 'All' | 'Favorites' | 'Recent'>('All')
  const [search, setSearch] = useState('')
  const [favorites, setFavorites] = useState<string[]>([])
  const [recentFilters, setRecentFilters] = useState<string[]>([])
  const [preferencesLoaded, setPreferencesLoaded] = useState(false)

  const [photos, setPhotos] = useState<Photo[]>([])
  const [editingId, setEditingId] = useState<string | null>(null)
  const [stripPhotoIds, setStripPhotoIds] = useState<string[]>([])
  const [exportError, setExportError] = useState('')
  const [advancedProcessingConsent, setAdvancedProcessingConsent] = useState(false)

  const editingPhoto = useMemo(() => photos.find((photo) => photo.id === editingId) ?? null, [editingId, photos])
  const selectedFilter = FILTER_CATALOG.find((filter) => filter.id === selectedFilterId)

  const cancelPhotoProcessing = useCallback((photoId?: string) => {
    if (photoId) {
      photoProcessingRef.current.get(photoId)?.abort()
      photoProcessingRef.current.delete(photoId)
    } else {
      for (const controller of photoProcessingRef.current.values()) controller.abort()
      photoProcessingRef.current.clear()
    }

    const scheduled = scheduledProcessingRef.current
    if (scheduled && (!photoId || scheduled.photoId === photoId)) {
      window.clearTimeout(scheduled.timeoutId)
      scheduledProcessingRef.current = null
    }
  }, [])

  const processAdvancedPhoto = useCallback((photoId: string, sourceData: string, effectId: string, effectIntensity: number) => {
    if (!advancedProcessingConsent) {
      setPhotos((current) => current.map((photo) => photo.id === photoId && photo.advancedEffectId === effectId
        ? {
            ...photo,
            processingStatus: 'error',
            processingError: 'Allow photo processing in Advanced filters before retrying this effect.',
          }
        : photo))
      return
    }

    cancelPhotoProcessing(photoId)
    const controller = new AbortController()
    photoProcessingRef.current.set(photoId, controller)
    setPhotos((current) => current.map((photo) => photo.id === photoId && photo.advancedEffectId === effectId
      ? { ...photo, processingStatus: 'pending', processingError: undefined }
      : photo))

    void processCapturedPhoto(sourceData, effectId, effectIntensity, advancedProcessingConsent, controller.signal)
      .then((processedData) => {
        if (controller.signal.aborted) return
        setPhotos((current) => current.map((photo) => photo.id === photoId && photo.advancedEffectId === effectId
          ? { ...photo, data: processedData, processingStatus: 'complete', processingError: undefined }
          : photo))
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setPhotos((current) => current.map((photo) => photo.id === photoId && photo.advancedEffectId === effectId
          ? {
              ...photo,
              data: photo.originalData ?? photo.data,
              processingStatus: 'error',
              processingError: error instanceof Error ? error.message : 'The advanced effect could not be applied.',
            }
          : photo))
      })
      .finally(() => {
        if (photoProcessingRef.current.get(photoId) === controller) photoProcessingRef.current.delete(photoId)
      })
  }, [advancedProcessingConsent, cancelPhotoProcessing])

  useEffect(() => {
    processorRef.current = createFilterProcessor()
    try {
      const savedFavorites = JSON.parse(window.localStorage.getItem(FAVORITES_KEY) || '[]') as unknown
      const savedRecent = JSON.parse(window.localStorage.getItem(RECENTS_KEY) || '[]') as unknown
      if (Array.isArray(savedFavorites)) setFavorites(savedFavorites.filter((id): id is string => typeof id === 'string'))
      if (Array.isArray(savedRecent)) setRecentFilters(savedRecent.filter((id): id is string => typeof id === 'string').slice(0, 12))
    } catch {
      setFavorites([])
      setRecentFilters([])
    }
    setPreferencesLoaded(true)

    return () => {
      cameraRequestRef.current += 1
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      if (flashTimeoutRef.current !== null) window.clearTimeout(flashTimeoutRef.current)
      cancelPhotoProcessing()
    }
  }, [cancelPhotoProcessing])

  useEffect(() => {
    if (!preferencesLoaded) return
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
      window.localStorage.setItem(RECENTS_KEY, JSON.stringify(recentFilters))
    } catch {
      return
    }
  }, [favorites, recentFilters, preferencesLoaded])

  useEffect(() => {
    if (!activeModal) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveModal(null)
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [activeModal])

  useEffect(() => {
    if (!cameraActive) return
    void navigator.mediaDevices?.enumerateDevices().then((devices) => {
      setCameraDevices(devices.filter((device) => device.kind === 'videoinput'))
    }).catch(() => setCameraDevices([]))
  }, [cameraActive])

  const stopCamera = useCallback(() => {
    cameraRequestRef.current += 1
    const stream = streamRef.current
    streamRef.current = null
    stream?.getTracks().forEach((track) => track.stop())
    if (videoRef.current) videoRef.current.srcObject = null
    setCameraActive(false)
    setCameraBusy(false)
    setCountdown(null)
  }, [])

  const startCamera = useCallback(async (mode: FacingMode = facingMode, deviceId?: string) => {
    stopCamera()
    setCameraError('')
    setCameraBusy(true)
    const requestId = ++cameraRequestRef.current
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('This browser does not support camera access. Try a current browser over HTTPS.')
      setCameraBusy(false)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId
          ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: mode === 'environment' ? { exact: mode } : { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      const video = videoRef.current
      if (!video) {
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        setCameraBusy(false)
        return
      }
      video.srcObject = stream
      await video.play()
      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        if (video.srcObject === stream) video.srcObject = null
        return
      }
      for (const track of stream.getVideoTracks()) {
        const settings = track.getSettings()
        if (settings.deviceId) setSelectedCameraId(settings.deviceId)
        track.onended = () => {
          if (streamRef.current !== stream) return
          streamRef.current = null
          if (videoRef.current) videoRef.current.srcObject = null
          setCameraActive(false)
          setCameraBusy(false)
          setCameraError('The camera stream was interrupted. Reconnect it and start the camera again.')
        }
      }
      setFacingMode(mode)
      setCameraActive(true)
      setCameraBusy(false)
    } catch (error) {
      if (requestId !== cameraRequestRef.current) return
      const failedStream = streamRef.current
      failedStream?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      if (videoRef.current?.srcObject === failedStream) videoRef.current.srcObject = null
      setCameraError(cameraErrorMessage(error, mode))
      setCameraBusy(false)
    }
  }, [facingMode, stopCamera])

  useEffect(() => {
    if (!cameraActive || activeModal === 'filters' || editingPhoto || !videoRef.current || !stageCanvasRef.current || !processorRef.current) return
    let frame = 0
    let lastDraw = 0
    const activeFilter = FILTER_CATALOG.find((filter) => filter.id === selectedFilterId)
    const activeEffect = activeFilter?.effect
    const advancedFilterSelected = isAdvancedFilter(activeFilter)
    const expensiveEffect = ['fisheye', 'kaleidoscope', 'sketch', 'cartoon', 'chromatic', 'glitch', 'vhs'].includes(activeEffect ?? '')
    const previewSize = expensiveEffect ? 480 : 560
    const frameInterval = 1000 / 30
    const draw = (timestamp: number) => {
      const video = videoRef.current
      const canvas = stageCanvasRef.current
      const processor = processorRef.current
      if (!video || !canvas || !processor) return
      if (timestamp - lastDraw >= frameInterval && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
        try {
          processor.render(
            video,
            canvas,
            showOriginal || advancedFilterSelected ? ORIGINAL_FILTER_ID : selectedFilterId,
            showOriginal || advancedFilterSelected ? 0 : intensity / 100,
            previewSize,
            41,
            showOriginal ? DEFAULT_PHOTO_ADJUSTMENTS : adjustments,
          )
          const dimensions = `${canvas.width}x${canvas.height}`
          if (canvas.width && canvas.height && previewDimensionsRef.current !== dimensions) {
            previewDimensionsRef.current = dimensions
            setPreviewDimensions({ width: canvas.width, height: canvas.height })
          }
        } catch {
          setCameraError('The live preview could not apply that look. Choose another filter or reset it.')
        }
        lastDraw = timestamp
      }
      frame = window.requestAnimationFrame(draw)
    }
    frame = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(frame)
  }, [activeModal, adjustments, cameraActive, editingPhoto, intensity, selectedFilterId, showOriginal])

  useEffect(() => {
    if (!editingPhoto || !stageCanvasRef.current || !processorRef.current) return
    let disposed = false
    const isAdvanced = editingPhoto.processingType === 'advanced'
    const imageData = showOriginal
      ? editingPhoto.originalData ?? editingPhoto.data
      : isAdvanced
        ? editingPhoto.data
        : editingPhoto.originalData ?? editingPhoto.data
    void loadImage(imageData).then((image) => {
      if (disposed || !stageCanvasRef.current || !processorRef.current) return
      processorRef.current.render(
        image,
        stageCanvasRef.current,
        showOriginal || isAdvanced ? ORIGINAL_FILTER_ID : editingPhoto.filterId,
        showOriginal || isAdvanced ? 0 : editingPhoto.intensity,
        1500,
        41,
        showOriginal ? DEFAULT_PHOTO_ADJUSTMENTS : editingPhoto.adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS,
      )
    }).catch(() => setExportError('This captured photo could not be prepared for editing.'))
    return () => { disposed = true }
  }, [editingPhoto, showOriginal])

  const selectFilter = useCallback((filterId: string) => {
    const nextFilter = FILTER_CATALOG.find((filter) => filter.id === filterId)
    const advanced = isAdvancedFilter(nextFilter)
    const effectId = advancedEffectIdFor(nextFilter)
    setSelectedFilterId(filterId)
    setShowOriginal(false)
    if (filterId !== ORIGINAL_FILTER_ID) {
      setRecentFilters((current) => [filterId, ...current.filter((item) => item !== filterId)].slice(0, 12))
    }
    if (editingId) {
      const sourceData = editingPhoto?.originalData ?? editingPhoto?.data
      cancelPhotoProcessing(editingId)
      setPhotos((current) => current.map((photo) => {
        if (photo.id !== editingId) return photo
        const updatedPhoto: Photo = {
          ...photo,
          data: sourceData ?? photo.data,
          filterId,
          intensity: filterId === ORIGINAL_FILTER_ID ? 1 : intensity / 100,
          processingType: advanced ? 'advanced' : 'realtime',
          advancedEffectId: advanced ? effectId : undefined,
          processingStatus: advanced ? (effectId ? 'pending' : 'error') : undefined,
          processingError: advanced && !effectId ? 'This advanced filter is not configured for photo processing.' : undefined,
        }
        return updatedPhoto
      }))
      if (advanced && effectId && sourceData) {
        processAdvancedPhoto(editingId, sourceData, effectId, intensity / 100)
      }
    }
    if (filterId === ORIGINAL_FILTER_ID) setIntensity(100)
  }, [cancelPhotoProcessing, editingId, editingPhoto, intensity, processAdvancedPhoto])

  const updateIntensity = useCallback((value: number) => {
    setIntensity(value)
    if (editingId) {
      const photo = editingPhoto
      if (photo?.processingType === 'advanced' && photo.advancedEffectId) {
        const sourceData = photo.originalData ?? photo.data
        const effectId = photo.advancedEffectId
        cancelPhotoProcessing(editingId)
        setPhotos((current) => current.map((currentPhoto) => currentPhoto.id === editingId
          ? {
              ...currentPhoto,
              data: sourceData,
              intensity: value / 100,
              processingStatus: 'pending',
              processingError: undefined,
            }
          : currentPhoto))
        const timeoutId = window.setTimeout(() => {
          scheduledProcessingRef.current = null
          processAdvancedPhoto(editingId, sourceData, effectId, value / 100)
        }, 250)
        scheduledProcessingRef.current = { photoId: editingId, timeoutId }
        return
      }
      setPhotos((current) => current.map((currentPhoto) => currentPhoto.id === editingId
        ? { ...currentPhoto, intensity: value / 100 }
        : currentPhoto))
    }
  }, [cancelPhotoProcessing, editingId, editingPhoto, processAdvancedPhoto])

  const updateAdjustment = useCallback((key: keyof PhotoAdjustments, value: number) => {
    setAdjustments((current) => ({ ...current, [key]: value }))
    if (editingId) {
      setPhotos((current) => current.map((photo) => photo.id === editingId
        ? { ...photo, adjustments: { ...(photo.adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS), [key]: value } }
        : photo))
    }
  }, [editingId])

  const resetAdjustments = useCallback(() => {
    setAdjustments(DEFAULT_PHOTO_ADJUSTMENTS)
    if (editingId) {
      setPhotos((current) => current.map((photo) => photo.id === editingId
        ? { ...photo, adjustments: DEFAULT_PHOTO_ADJUSTMENTS }
        : photo))
    }
  }, [editingId])

  const toggleFavorite = (filterId: string) => {
    setFavorites((current) => current.includes(filterId)
      ? current.filter((item) => item !== filterId)
      : [filterId, ...current])
  }

  const resetFilter = () => {
    setIntensity(100)
    selectFilter(ORIGINAL_FILTER_ID)
  }

  const capturePhoto = useCallback(() => {
    const video = videoRef.current
    if (!video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth || !video.videoHeight) {
      setCameraError('The camera is not ready yet. Wait for the preview, then try again.')
      return
    }
    const canvas = document.createElement('canvas')
    const sourceWidth = video.videoWidth
    const sourceHeight = video.videoHeight
    const preview = stageCanvasRef.current
    const targetRatio = previewRatio === 'preview' && preview?.clientWidth && preview.clientHeight
      ? preview.clientWidth / preview.clientHeight
      : previewRatio === '1:1' ? 1 : previewRatio === '4:3' ? 4 / 3 : 16 / 9
    let cropWidth = sourceWidth
    let cropHeight = sourceHeight
    if (sourceWidth / sourceHeight > targetRatio) {
      cropWidth = Math.round(sourceHeight * targetRatio)
    } else {
      cropHeight = Math.round(sourceWidth / targetRatio)
    }
    canvas.width = cropWidth
    canvas.height = cropHeight
    const cropX = Math.round((sourceWidth - cropWidth) / 2)
    const cropY = Math.round((sourceHeight - cropHeight) / 2)
    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('The browser could not prepare a photo. Try restarting the camera.')
      return
    }
    if (mirrorPreview) {
      context.save()
      context.translate(canvas.width, 0)
      context.scale(-1, 1)
      context.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height)
      context.restore()
    } else {
      context.drawImage(video, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height)
    }
    if (flashEnabled) {
      const flash = context.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * 0.06, canvas.width / 2, canvas.height / 2, canvas.width * 0.78)
      flash.addColorStop(0, 'rgba(255,251,238,.36)')
      flash.addColorStop(1, 'rgba(255,241,209,.04)')
      context.fillStyle = flash
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    if (cameraOverlay !== 'none') {
      context.save()
      context.globalAlpha = 0.72
      for (let index = 0; index < 10; index += 1) {
        const x = canvas.width * (0.08 + ((index * 19) % 84) / 100)
        const y = canvas.height * (0.12 + ((index * 31) % 68) / 100)
        const size = Math.max(12, Math.round(Math.min(canvas.width, canvas.height) * 0.018))
        if (cameraOverlay === 'hearts') {
          context.fillStyle = '#f1b0c2'
          context.beginPath()
          context.arc(x - size * 0.32, y, size * 0.38, 0, Math.PI * 2)
          context.arc(x + size * 0.32, y, size * 0.38, 0, Math.PI * 2)
          context.fill()
          context.beginPath()
          context.moveTo(x - size * 0.62, y)
          context.lineTo(x, y + size * 0.9)
          context.lineTo(x + size * 0.62, y)
          context.closePath()
          context.fill()
        } else if (cameraOverlay === 'sparkles') {
          context.strokeStyle = '#d6b56d'
          context.lineWidth = Math.max(2, size * 0.12)
          context.beginPath()
          context.moveTo(x - size, y)
          context.lineTo(x + size, y)
          context.moveTo(x, y - size)
          context.lineTo(x, y + size)
          context.stroke()
        } else {
          context.fillStyle = '#f1d9c8'
          context.strokeStyle = '#d6b56d'
          context.lineWidth = Math.max(1, size * 0.08)
          for (let petal = 0; petal < 5; petal += 1) {
            const angle = (petal / 5) * Math.PI * 2
            context.beginPath()
            context.arc(x + Math.cos(angle) * size * 0.45, y + Math.sin(angle) * size * 0.45, size * 0.28, 0, Math.PI * 2)
            context.fill()
            context.stroke()
          }
        }
      }
      context.restore()
    }
    const selectedPreset = FILTER_CATALOG.find((filter) => filter.id === selectedFilterId)
    const advanced = isAdvancedFilter(selectedPreset)
    const effectId = advancedEffectIdFor(selectedPreset)
    const originalData = canvas.toDataURL('image/jpeg', 0.94)
    const createdAt = Date.now()
    const id = `${createdAt}-${Math.random().toString(36).slice(2, 8)}`
    const photo: Photo = {
      id,
      data: originalData,
      ...(advanced ? { originalData } : {}),
      filterId: selectedFilterId,
      intensity: intensity / 100,
      adjustments: { ...adjustments },
      createdAt,
      processingType: advanced ? 'advanced' : 'realtime',
      advancedEffectId: effectId,
      processingStatus: advanced ? (effectId ? 'pending' : 'error') : undefined,
      processingError: advanced && !effectId ? 'This advanced filter is not configured for photo processing.' : undefined,
    }
    const evictedId = photos.length >= MAX_PHOTOS ? photos[photos.length - 1]?.id : undefined
    if (evictedId) cancelPhotoProcessing(evictedId)
    setPhotos((current) => [photo, ...current].slice(0, MAX_PHOTOS))
    if (advanced && effectId) processAdvancedPhoto(id, originalData, effectId, intensity / 100)
    setStripPhotoIds((current) => {
      const available = evictedId ? current.filter((selected) => selected !== evictedId) : current
      return available.length < 9 ? [...available, id] : available
    })
    setEditingId(null)
    setShowOriginal(false)
    setExportError('')
    setFlashVisible(true)
    if (flashTimeoutRef.current !== null) window.clearTimeout(flashTimeoutRef.current)
    flashTimeoutRef.current = window.setTimeout(() => setFlashVisible(false), 150)
  }, [adjustments, cameraOverlay, cancelPhotoProcessing, flashEnabled, intensity, mirrorPreview, photos, previewRatio, processAdvancedPhoto, selectedFilterId])

  useEffect(() => {
    if (countdown === null) return
    if (countdown === 0) {
      setCountdown(null)
      capturePhoto()
      if (burstRemaining > 1) {
        setBurstRemaining((current) => current - 1)
        setCountdown(3)
      } else {
        setBurstRemaining(0)
      }
      return
    }
    const timeout = window.setTimeout(() => setCountdown((current) => current === null ? null : current - 1), 1000)
    return () => window.clearTimeout(timeout)
  }, [burstRemaining, capturePhoto, countdown])

  const beginCountdown = () => {
    if (!cameraActive || editingPhoto) return
    setCameraError('')
    setBurstRemaining(0)
    setCountdown(timerSeconds)
  }

  const takeFourPhotos = () => {
    if (!cameraActive || editingPhoto) return
    setCameraError('')
    setBurstRemaining(4)
    setCountdown(timerSeconds)
  }

  const switchCamera = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user'
    void startCamera(nextMode)
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.()
    } else {
      void document.exitFullscreen?.()
    }
  }

  const downloadPhoto = async (photo: Photo) => {
    setExportError('')
    if (!isPhotoReadyForExport(photo)) {
      setExportError(photo.processingStatus === 'pending'
        ? 'Wait for the advanced effect to finish before downloading this photo.'
        : 'Retry the advanced effect or switch this photo to Original before downloading.')
      return
    }

    try {
      const isAdvanced = photo.processingType === 'advanced'
      const imageData = isAdvanced ? photo.data : photo.originalData ?? photo.data
      const image = await loadImage(imageData)
      const canvas = document.createElement('canvas')
      createFilterProcessor().render(
        image,
        canvas,
        isAdvanced ? ORIGINAL_FILTER_ID : photo.filterId,
        isAdvanced ? 0 : photo.intensity,
        Number.POSITIVE_INFINITY,
        41,
        photo.adjustments,
      )
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error('The image could not be encoded.')), 'image/jpeg', 0.96)
      })
      downloadBlob(blob, `ella-memory-${photo.createdAt}.jpg`)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'This photo could not be downloaded.')
    }
  }

  const clearPhotos = () => {
    if (!window.confirm('Clear every saved photo from this page?')) return
    cancelPhotoProcessing()
    setPhotos([])
    setStripPhotoIds([])
    setEditingId(null)
    setExportError('')
  }

  const removePhoto = (id: string) => {
    if (!window.confirm('Delete this saved photo?')) return
    cancelPhotoProcessing(id)
    setPhotos((current) => current.filter((photo) => photo.id !== id))
    setStripPhotoIds((current) => current.filter((selected) => selected !== id))
    if (editingId === id) setEditingId(null)
  }

  const changePhotoFilter = (filterId: string) => {
    selectFilter(filterId)
  }

  const editPhoto = (photo: Photo) => {
    setEditingId(photo.id)
    setSelectedFilterId(photo.filterId)
    setIntensity(Math.round(photo.intensity * 100))
    setAdjustments(photo.adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS)
    setShowOriginal(false)
  }

  const retryPhotoProcessing = (photo: Photo) => {
    if (photo.processingType !== 'advanced' || !photo.advancedEffectId) return
    processAdvancedPhoto(
      photo.id,
      photo.originalData ?? photo.data,
      photo.advancedEffectId,
      photo.intensity,
    )
  }

  const displayedError = cameraError || exportError
  const isEditing = Boolean(editingPhoto)
  return (
    <main className={`garden-page fixed inset-0 h-[100dvh] w-screen overflow-hidden text-ivory-50 ${activeModal ? 'z-[50]' : ''}`}>
      <Navigation visible={navigationVisible} />
      <section className="absolute inset-0 h-[100dvh] w-screen overflow-hidden">
        <button
          type="button"
          onClick={() => setNavigationVisible((visible) => !visible)}
          aria-controls="site-navigation"
          aria-pressed={navigationVisible}
          aria-label={navigationVisible ? 'Hide navigation' : 'Show navigation'}
          style={{ top: navigationVisible ? 'calc(max(0.75rem, env(safe-area-inset-top)) + 4.5rem)' : 'max(0.75rem, env(safe-area-inset-top))' }}
          className="absolute right-3 z-[60] grid h-11 w-11 place-items-center rounded-full border border-gold-400/25 bg-plum-900/85 text-lavender-300 shadow-lg backdrop-blur-sm transition-[top,color,border-color] duration-300 hover:border-gold-400/60 hover:text-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 motion-reduce:transition-none"
        >
          {navigationVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
        <section aria-label="Camera" className="absolute inset-0 overflow-hidden bg-[linear-gradient(145deg,#35204F,#24152F_68%)]">
          <div className="absolute inset-0">
            <video ref={videoRef} playsInline muted aria-hidden="true" className="pointer-events-none absolute h-px w-px opacity-0" />
            <canvas
              ref={stageCanvasRef}
              role="img"
              aria-label={isEditing ? 'Edited photograph preview' : 'Live camera preview'}
              className={`absolute inset-0 h-full w-full object-cover ${cameraActive || isEditing ? 'block' : 'hidden'} ${mirrorPreview ? 'scale-x-[-1]' : ''}`}
            />
            {cameraOverlay !== 'none' && (cameraActive || isEditing) && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
                {Array.from({ length: 10 }).map((_, index) => {
                  const left = 8 + ((index * 19) % 84)
                  const top = 12 + ((index * 31) % 68)
                  return (
                    <span
                      key={index}
                      className="absolute text-pink-100/75 motion-safe:animate-pulse"
                      style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${(index % 5) * 180}ms` }}
                    >
                      {cameraOverlay === 'hearts' && <Heart className="h-5 w-5 fill-pink-200/50" />}
                      {cameraOverlay === 'sparkles' && <Sparkles className="h-5 w-5 text-gold-400" />}
                      {cameraOverlay === 'flowers' && <Flower2 className="h-5 w-5 text-pink-100" />}
                    </span>
                  )
                })}
              </div>
            )}
            {showCompositionGrid && (cameraActive || isEditing) && (
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-[1] h-full w-full"
                viewBox={`0 0 ${previewDimensions.width} ${previewDimensions.height}`}
                preserveAspectRatio="xMidYMid meet"
              >
                <path
                  d={`M ${previewDimensions.width / 2} 0 V ${previewDimensions.height} M 0 ${previewDimensions.height / 2} H ${previewDimensions.width}`}
                  fill="none"
                  stroke="white"
                  strokeOpacity="0.62"
                  strokeWidth="1.5"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}
            {!cameraActive && !isEditing && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center">
                <span className="mb-4 grid h-14 w-14 place-items-center rounded-full border border-gold-400/35 bg-emerald-800/35">
                  <Camera className="h-7 w-7 text-gold-400" strokeWidth={1.3} />
                </span>
                <h2 className="font-serif text-2xl md:text-3xl">{cameraBusy ? 'Waking up the camera…' : 'Ready for your moment?'}</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-lavender-300">Camera access begins only when you ask. Photos stay in this browser.</p>
                <button type="button" disabled={cameraBusy} onClick={() => void startCamera()} className="mt-5 min-h-12 rounded-full bg-gold-400 px-7 font-semibold text-purple-800 transition hover:bg-[#e8d4a2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50">
                  {cameraBusy ? 'Starting…' : 'Open camera'}
                </button>
              </div>
            )}
            {countdown !== null && (
              <div className="absolute inset-0 z-20 grid place-items-center bg-plum-900/35 font-serif text-8xl text-ivory-50" aria-live="assertive" aria-atomic="true">
                {countdown || 'Smile'}
              </div>
            )}
            {flashVisible && <div aria-hidden="true" className="absolute inset-0 z-30 bg-white transition-opacity duration-150" />}
            {(cameraActive || isEditing) && (
              <div className="absolute bottom-3 left-3 z-[2] flex items-center gap-2">
                <span className="max-w-[14rem] truncate rounded-full bg-plum-900/75 px-3 py-1.5 text-xs text-ivory-50">
                  {isEditing
                    ? 'Editing captured photo'
                    : isAdvancedFilter(selectedFilter)
                      ? `${selectedFilter?.name ?? 'Advanced effect'} · applies after capture`
                      : `${selectedFilter?.name ?? 'Original'} · ${intensity}%`}
                </span>
                {isEditing && <button type="button" onClick={() => setShowOriginal((value) => !value)} className="grid h-9 place-items-center rounded-full bg-plum-900/75 px-3 text-xs text-ivory-50">{showOriginal ? 'Original' : 'Before / after'}</button>}
              </div>
            )}
          </div>

          <div className="absolute left-1/2 top-[max(.75rem,env(safe-area-inset-top))] z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-gold-400/25 bg-plum-900/78 p-1 shadow-[0_10px_32px_rgba(13,7,18,.36)] backdrop-blur-md sm:gap-2 sm:p-1.5">
            <button type="button" onClick={switchCamera} disabled={!cameraActive || cameraBusy} title="Switch camera" aria-label="Switch camera" className="grid h-10 w-10 place-items-center rounded-full text-ivory-50 transition hover:text-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 disabled:cursor-not-allowed disabled:opacity-40">
              <SwitchCamera className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setTimerSeconds((current) => current === 3 ? 5 : current === 5 ? 10 : 3)} title={`Countdown ${timerSeconds} seconds`} aria-label={`Countdown ${timerSeconds} seconds`} className="grid h-10 w-10 place-items-center rounded-full text-ivory-50 transition hover:text-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400">
              <span className="relative"><Timer className="h-4 w-4" /><span className="absolute -bottom-2 left-1/2 -translate-x-1/2 text-[8px] font-bold">{timerSeconds}</span></span>
            </button>
            <button type="button" onClick={takeFourPhotos} disabled={!cameraActive || countdown !== null || isEditing} title="Take 4 photos" aria-label="Take 4 photos" className="grid h-10 w-10 place-items-center rounded-full text-ivory-50 transition hover:text-gold-400 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400">
              <CopyPlus className="h-4 w-4" />
            </button>
          </div>

          <div className="absolute bottom-[calc(max(.875rem,env(safe-area-inset-bottom))+6.5rem)] left-1/2 z-20 flex -translate-x-1/2 items-end gap-2 sm:bottom-[max(.875rem,env(safe-area-inset-bottom))] sm:gap-3">
            <button type="button" onClick={() => setActiveModal('camera')} aria-label="Open camera settings" title="Settings" className="grid h-12 w-12 place-items-center rounded-full border border-gold-400/35 bg-plum-900/82 text-gold-400 shadow-[0_10px_32px_rgba(13,7,18,.38)] backdrop-blur-md transition hover:scale-105 hover:border-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 sm:h-[52px] sm:w-[52px]">
              <Aperture className="h-[20px] w-[20px] sm:h-[22px] sm:w-[22px]" />
            </button>
            <button
              type="button"
              disabled={!cameraActive || countdown !== null || isEditing}
              onClick={beginCountdown}
              aria-label={`Capture photo after ${timerSeconds} seconds`}
              className="grid h-[68px] w-[68px] place-items-center rounded-full border-[5px] border-ivory-50 bg-gold-400 shadow-[0_0_0_6px_rgba(214,181,109,.22),0_16px_38px_rgba(13,7,18,.42)] transition-transform hover:scale-[1.04] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none sm:h-[80px] sm:w-[80px]"
            >
              <span className="sr-only">Capture photo</span>
            </button>
            <button type="button" onClick={() => setActiveModal('filters')} aria-label="Open filters" title="Filters" className="flex h-12 items-center justify-center gap-2 rounded-full border border-gold-400/35 bg-plum-900/82 px-3 text-gold-400 shadow-[0_10px_32px_rgba(13,7,18,.38)] backdrop-blur-md transition hover:scale-105 hover:border-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 sm:h-[52px]">
              <SlidersHorizontal className="h-5 w-5" />
              <span className="text-xs font-medium">Filters</span>
            </button>
            <button type="button" onClick={() => setActiveModal('collection')} aria-label="Open photostrip layout options and saved photos" title="Photostrip layout" className="relative grid h-12 w-12 place-items-center rounded-full border border-gold-400/35 bg-plum-900/82 text-gold-400 shadow-[0_10px_32px_rgba(13,7,18,.38)] backdrop-blur-md transition hover:scale-105 hover:border-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 sm:h-[52px] sm:w-[52px]">
              <Images className="h-[20px] w-[20px] sm:h-[22px] sm:w-[22px]" />
              {photos.length > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold-400 px-1 text-[9px] font-bold text-purple-800">{photos.length}</span>}
            </button>
          </div>
        </section>

        {displayedError && (
          <div role="alert" className="absolute bottom-28 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-start justify-between gap-3 rounded-xl border border-pink-100/25 bg-plum-900/95 px-4 py-3 text-sm text-pink-100 shadow-xl">
            <span>{displayedError}</span>
            <button type="button" onClick={() => { setCameraError(''); setExportError('') }} aria-label="Dismiss message" className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-white/10"><X className="h-4 w-4" /></button>
          </div>
        )}
      </section>

      <PhotoBoothModal open={activeModal === 'camera'} title="Camera settings" onClose={() => setActiveModal(null)} className="max-w-xl">
        <div className="space-y-5 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={switchCamera} disabled={!cameraActive || cameraBusy} className="flex min-h-14 items-center justify-between rounded-xl border border-gold-400/20 px-4 text-sm text-ivory-50 transition hover:border-gold-400/60 disabled:opacity-40">
              <span>Switch camera</span><SwitchCamera className="h-5 w-5 text-gold-400" />
            </button>
            <button type="button" onClick={() => setShowCompositionGrid((visible) => !visible)} aria-pressed={showCompositionGrid} disabled={!cameraActive && !isEditing} className={`flex min-h-14 items-center justify-between rounded-xl border px-4 text-sm transition disabled:opacity-40 ${showCompositionGrid ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-gold-400/20 text-ivory-50 hover:border-gold-400/60'}`}>
              <span>Composition grid</span><Grid2X2 className="h-5 w-5 text-gold-400" />
            </button>
            <button type="button" onClick={() => setMirrorPreview((value) => !value)} aria-pressed={mirrorPreview} className={`flex min-h-14 items-center justify-between rounded-xl border px-4 text-sm transition ${mirrorPreview ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-gold-400/20 text-ivory-50 hover:border-gold-400/60'}`}>
              <span>Mirror preview</span><Check className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => setFlashEnabled((value) => !value)} aria-pressed={flashEnabled} className={`flex min-h-14 items-center justify-between rounded-xl border px-4 text-sm transition ${flashEnabled ? 'border-gold-400 bg-gold-400/10 text-gold-400' : 'border-gold-400/20 text-ivory-50 hover:border-gold-400/60'}`}>
              <span>Capture flash</span><Sparkles className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => void toggleFullscreen()} className="flex min-h-14 items-center justify-between rounded-xl border border-gold-400/20 px-4 text-sm text-ivory-50 transition hover:border-gold-400/60">
              <span>Toggle full screen</span><Maximize2 className="h-5 w-5 text-gold-400" />
            </button>
          </div>

          {cameraDevices.length > 1 && (
            <label className="block space-y-2 rounded-xl border border-gold-400/20 p-4">
              <span className="text-sm text-ivory-50">Available cameras</span>
              <select value={selectedCameraId} onChange={(event) => { const id = event.target.value; setSelectedCameraId(id); void startCamera(facingMode, id) }} className="min-h-12 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50 outline-none">
                {cameraDevices.map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `Camera ${index + 1}`}</option>)}
              </select>
            </label>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-2 rounded-xl border border-gold-400/20 p-4">
              <span className="text-sm text-ivory-50">Countdown</span>
              <select value={timerSeconds} onChange={(event) => setTimerSeconds(Number(event.target.value) as 3 | 5 | 10)} className="min-h-11 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50">
                <option value="3">3 seconds</option><option value="5">5 seconds</option><option value="10">10 seconds</option>
              </select>
            </label>
            <label className="space-y-2 rounded-xl border border-gold-400/20 p-4">
              <span className="text-sm text-ivory-50">Camera overlay</span>
              <select value={cameraOverlay} onChange={(event) => setCameraOverlay(event.target.value as 'none' | 'hearts' | 'sparkles' | 'flowers')} className="min-h-11 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50">
                <option value="none">None</option><option value="hearts">Floating hearts</option><option value="sparkles">Sparkles</option><option value="flowers">Flowers</option>
              </select>
            </label>
            <label className="space-y-2 rounded-xl border border-gold-400/20 p-4">
              <span className="text-sm text-ivory-50">Capture aspect ratio</span>
              <select value={previewRatio} onChange={(event) => setPreviewRatio(event.target.value as PreviewRatio)} className="min-h-11 w-full rounded-lg border border-gold-400/20 bg-plum-900 px-3 text-sm text-ivory-50">
                <option value="preview">Match camera preview</option><option value="16:9">16:9 landscape</option><option value="4:3">4:3 classic</option><option value="1:1">1:1 square</option>
              </select>
            </label>
          </div>

          {cameraActive
            ? <button type="button" onClick={stopCamera} className="min-h-12 w-full rounded-full border border-pink-100/30 text-sm text-pink-100 transition hover:border-pink-100">Stop camera</button>
            : <button type="button" disabled={cameraBusy} onClick={() => void startCamera()} className="min-h-12 w-full rounded-full bg-gold-400 text-sm font-semibold text-purple-800 disabled:opacity-50">{cameraBusy ? 'Starting…' : 'Start camera'}</button>}
        </div>
      </PhotoBoothModal>

      <PhotoBoothModal open={activeModal === 'filters'} title="Filters & customization" onClose={() => setActiveModal(null)} className="max-w-5xl">
        <div className="space-y-5 p-4 md:p-6">
          {isAdvancedFilter(selectedFilter) && (
            <p role="status" className="rounded-xl border border-gold-400/25 bg-gold-400/10 px-4 py-3 text-sm leading-6 text-ivory-50">
              This effect is applied to a captured photo. Your live camera preview stays in the browser and is not sent for processing.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={() => setShowOriginal((value) => !value)} aria-pressed={showOriginal} className={`min-h-11 rounded-full border px-4 text-xs ${showOriginal ? 'border-gold-400 bg-gold-400 text-purple-800' : 'border-gold-400/25 text-ivory-50'}`}>
              {showOriginal ? 'Showing original' : 'Before / after'}
            </button>
            {isEditing && <button type="button" onClick={() => editingPhoto && void downloadPhoto(editingPhoto)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/25 px-4 text-xs text-ivory-50"><Download className="h-4 w-4" /> Save photo</button>}
            {isEditing && <button type="button" onClick={() => { setEditingId(null); setShowOriginal(false) }} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/25 px-4 text-xs text-ivory-50"><Check className="h-4 w-4" /> Done</button>}
          </div>
          {isEditing && editingPhoto?.processingStatus && (
            <div
              role={editingPhoto.processingStatus === 'error' ? 'alert' : 'status'}
              aria-live={editingPhoto.processingStatus === 'error' ? 'assertive' : 'polite'}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
                editingPhoto.processingStatus === 'error'
                  ? 'border-pink-100/30 bg-pink-100/10 text-pink-100'
                  : 'border-gold-400/25 bg-gold-400/10 text-ivory-50'
              }`}
            >
              <span>
                {editingPhoto.processingStatus === 'pending'
                  ? 'Applying the advanced effect…'
                  : editingPhoto.processingStatus === 'complete'
                    ? 'Advanced effect ready.'
                    : editingPhoto.processingError ?? 'The advanced effect could not be applied.'}
              </span>
              {editingPhoto.processingStatus === 'error' && editingPhoto.advancedEffectId && (
                <button
                  type="button"
                  onClick={() => retryPhotoProcessing(editingPhoto)}
                  className="min-h-11 rounded-full border border-pink-100/40 px-4 text-xs font-semibold text-ivory-50 hover:bg-pink-100/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
                >
                  Retry effect
                </button>
              )}
            </div>
          )}
          <FilterLibrary
            selectedFilterId={selectedFilterId}
            intensity={intensity}
            adjustments={adjustments}
            favorites={favorites}
            recentFilters={recentFilters}
            activeCategory={activeCategory}
            search={search}
            onSelect={changePhotoFilter}
            onIntensityChange={updateIntensity}
            onToggleFavorite={toggleFavorite}
            onCategoryChange={setActiveCategory}
            onSearchChange={setSearch}
            onReset={resetFilter}
            advancedProcessingConsent={advancedProcessingConsent}
            onAdvancedProcessingConsentChange={setAdvancedProcessingConsent}
            cameraActive={cameraActive}
            cameraBusy={cameraBusy}
            cameraError={cameraError}
            cameraVideo={cameraActive ? videoRef.current : null}
            mirrorPreview={mirrorPreview}
            onStartCamera={() => void startCamera()}
          />
          <details className="overflow-hidden rounded-2xl border border-gold-400/20 bg-plum-900/60">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400">
              <span><span className="block font-serif text-xl">Photo adjustments</span><span className="mt-1 block text-xs text-lavender-300">Brightness, contrast, saturation, warmth, blur, vignette</span></span>
              <Sparkles className="h-5 w-5 text-gold-400" />
            </summary>
            <div className="border-t border-gold-400/15 px-4 py-5">
              <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                {ADJUSTMENT_CONTROLS.map((control) => {
                  const value = adjustments[control.key]
                  const inputId = `modal-adjustment-${control.key}`
                  return (
                    <div key={control.key} className="space-y-2">
                      <div className="flex items-center justify-between gap-3"><label htmlFor={inputId} className="text-sm">{control.label}</label><output htmlFor={inputId} className="text-xs text-lavender-300">{control.key === 'blur' ? value.toFixed(1) : `${value > 0 ? '+' : ''}${value}%`}</output></div>
                      <input id={inputId} type="range" min={control.min} max={control.max} step={control.step} value={value} onChange={(event) => updateAdjustment(control.key, Number(event.target.value))} className="h-2 w-full cursor-pointer accent-[#D6B56D]" />
                    </div>
                  )
                })}
              </div>
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-gold-400/15 pt-4">
                <p className="text-xs text-lavender-300">Adjustments follow the photo into downloads and strips.</p>
                <button type="button" onClick={resetAdjustments} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/30 px-4 text-xs"><RotateCcw className="h-4 w-4" /> Reset</button>
              </div>
            </div>
          </details>
        </div>
      </PhotoBoothModal>

      <PhotoBoothModal open={activeModal === 'collection'} title={`Photo collection · ${photos.length} saved`} onClose={() => setActiveModal(null)} className="max-w-6xl">
        <div className="grid min-h-[68dvh] md:grid-cols-[minmax(0,1.15fr)_minmax(320px,.85fr)]">
          <section aria-labelledby="saved-photos-heading" className="border-b border-gold-400/15 p-4 md:border-b-0 md:border-r md:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div><h3 id="saved-photos-heading" className="font-serif text-2xl">Saved photos</h3><p className="mt-1 text-xs text-lavender-300">{stripPhotoIds.length} selected for the strip</p></div>
              <button type="button" disabled={!photos.length} onClick={clearPhotos} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pink-100/25 px-4 text-xs text-pink-100 disabled:opacity-35"><Trash2 className="h-4 w-4" /> Clear</button>
            </div>
            {photos.length ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo) => {
                  const selected = stripPhotoIds.includes(photo.id)
                  const atLimit = stripPhotoIds.length >= 9 && !selected
                  return (
                    <article key={photo.id} className={`overflow-hidden rounded-xl border bg-plum-900 ${selected ? 'border-gold-400' : 'border-gold-400/20'}`}>
                      <button type="button" onClick={() => editPhoto(photo)} className="block aspect-[4/3] w-full overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400" aria-label={`Edit photo captured ${new Date(photo.createdAt).toLocaleTimeString()}`}>
                        <ProcessedPhoto photo={photo} alt={`Captured moment ${new Date(photo.createdAt).toLocaleTimeString()}`} className="h-full w-full object-cover" />
                      </button>
                      {photo.processingStatus && (
                        <div
                          role={photo.processingStatus === 'error' ? 'alert' : 'status'}
                          aria-live={photo.processingStatus === 'error' ? 'assertive' : 'polite'}
                          className={`flex flex-wrap items-center justify-between gap-2 px-2 py-2 text-[11px] ${
                            photo.processingStatus === 'error' ? 'text-pink-100' : 'text-lavender-300'
                          }`}
                        >
                          <span>
                            {photo.processingStatus === 'pending'
                              ? 'Applying effect…'
                              : photo.processingStatus === 'complete'
                                ? 'Effect ready'
                                : photo.processingError ?? 'Effect failed'}
                          </span>
                          {photo.processingStatus === 'error' && photo.advancedEffectId && (
                            <button
                              type="button"
                              onClick={() => retryPhotoProcessing(photo)}
                              className="min-h-9 rounded-full border border-pink-100/35 px-3 text-[11px] font-semibold text-ivory-50 hover:bg-pink-100/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      )}
                      <div className="flex items-center justify-between px-1">
                        <button
                          type="button"
                          onClick={() => void downloadPhoto(photo)}
                          aria-label={isPhotoReadyForExport(photo) ? 'Download photo' : 'Download unavailable until the advanced effect is ready'}
                          disabled={!isPhotoReadyForExport(photo)}
                          className="grid h-11 w-11 place-items-center text-gold-400 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => removePhoto(photo.id)} aria-label="Delete photo" className="grid h-11 w-11 place-items-center text-pink-100"><Trash2 className="h-4 w-4" /></button>
                      </div>
                      <button type="button" onClick={() => setStripPhotoIds((current) => current.includes(photo.id) ? current.filter((id) => id !== photo.id) : current.length < 9 ? [...current, photo.id] : current)} aria-pressed={selected} disabled={atLimit} className={`min-h-11 w-full border-t border-gold-400/15 px-2 text-xs disabled:opacity-40 ${selected ? 'bg-gold-400/10 text-gold-400' : 'text-lavender-300'}`}>
                        {selected ? 'Selected' : atLimit ? 'Strip full' : 'Add to strip'}
                      </button>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-gold-400/20 text-center">
                <div><ImagePlus className="mx-auto h-7 w-7 text-gold-400" /><p className="mt-3 text-sm text-lavender-300">Capture a photo to begin your collection.</p></div>
              </div>
            )}
          </section>

          <section aria-labelledby="strip-options-heading" className="p-4 md:p-5">
            <div className="mb-4 flex items-center justify-between gap-3"><div><h3 id="strip-options-heading" className="font-serif text-2xl">Photo strip</h3><p className="mt-1 text-xs text-lavender-300">{stripPhotoIds.length} / 9 frames selected</p></div></div>
            <div className="grid max-h-72 grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-2">
              {STRIP_TEMPLATES.slice(0, 12).map((template) => {
                const selected = stripTemplateId === template.id
                return (
                  <button key={template.id} type="button" onClick={() => setStripTemplateId(template.id)} aria-pressed={selected} className={`rounded-xl border p-2 text-left transition ${selected ? 'border-gold-400 bg-gold-400/10' : 'border-gold-400/15 hover:border-gold-400/50'}`}>
                    <span className="grid h-28 place-items-center rounded-lg bg-[linear-gradient(135deg,#24152f,#49365b)] p-3">
                      <span className={`grid h-full w-[55%] gap-1 rounded-sm bg-ivory-50 p-1 ${template.slots > 3 ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        {Array.from({ length: Math.min(template.slots, 4) }).map((_, index) => <span key={index} className="rounded-[2px] bg-[#76539A]" />)}
                      </span>
                    </span>
                    <span className="mt-2 block truncate text-xs font-semibold">{template.name}</span>
                    <span className="mt-1 block text-[10px] text-lavender-300">{template.category} · {template.slots} slots</span>
                  </button>
                )
              })}
            </div>
            <button type="button" disabled={!photos.length} onClick={() => setActiveModal('editor')} className="mt-5 min-h-12 w-full rounded-full bg-gold-400 px-5 text-sm font-semibold text-purple-800 disabled:cursor-not-allowed disabled:opacity-45">Edit Photo Strip</button>
          </section>
        </div>
      </PhotoBoothModal>

      <PhotoBoothModal open={activeModal === 'editor'} title="Photo strip editor" onClose={() => setActiveModal(null)} className="max-w-[1500px]">
        <StripComposer
          photos={photos}
          selectedIds={stripPhotoIds}
          onSelectionChange={setStripPhotoIds}
          initialTemplateId={stripTemplateId}
          onTemplateChange={setStripTemplateId}
        />
      </PhotoBoothModal>
    </main>
  )
}
