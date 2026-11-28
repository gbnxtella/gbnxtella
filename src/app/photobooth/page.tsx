'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  Check,
  Download,
  Eye,
  EyeOff,
  Grid2X2,
  Heart,
  ImagePlus,
  RotateCcw,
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
  FILTERS,
  FILTER_COUNT,
  ORIGINAL_FILTER_ID,
  createFilterProcessor,
} from '@/lib/photobooth/filters'
import type { FilterCategory, PhotoAdjustments } from '@/lib/photobooth/filters'
import type { StripPhoto } from '@/lib/photobooth/strip'

type Photo = StripPhoto
type FacingMode = 'user' | 'environment'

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

export default function PhotoBoothPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const stageCanvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ReturnType<typeof createFilterProcessor> | null>(null)
  const cameraRequestRef = useRef(0)
  const flashTimeoutRef = useRef<number | null>(null)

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
  const [navigationVisible, setNavigationVisible] = useState(true)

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

  const editingPhoto = useMemo(() => photos.find((photo) => photo.id === editingId) ?? null, [editingId, photos])
  const selectedFilter = FILTERS.find((filter) => filter.id === selectedFilterId)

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
    }
  }, [])

  useEffect(() => {
    if (!preferencesLoaded) return
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
      window.localStorage.setItem(RECENTS_KEY, JSON.stringify(recentFilters))
    } catch {
      return
    }
  }, [favorites, recentFilters, preferencesLoaded])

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

  const startCamera = useCallback(async (mode: FacingMode = facingMode) => {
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
        video: { facingMode: mode === 'environment' ? { exact: mode } : { ideal: mode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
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
        return
      }
      for (const track of stream.getVideoTracks()) {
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
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setCameraError(cameraErrorMessage(error, mode))
      setCameraBusy(false)
    }
  }, [facingMode, stopCamera])

  useEffect(() => {
    if (!cameraActive || editingPhoto || !videoRef.current || !stageCanvasRef.current || !processorRef.current) return
    let frame = 0
    let lastDraw = 0
    const activeEffect = FILTERS.find((filter) => filter.id === selectedFilterId)?.effect
    const expensiveEffect = ['fisheye', 'kaleidoscope', 'sketch', 'cartoon', 'chromatic', 'glitch', 'vhs'].includes(activeEffect ?? '')
    const previewSize = expensiveEffect ? 560 : 760
    const frameInterval = expensiveEffect ? 72 : 42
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
            showOriginal ? ORIGINAL_FILTER_ID : selectedFilterId,
            intensity / 100,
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
  }, [adjustments, cameraActive, editingPhoto, intensity, selectedFilterId, showOriginal])

  useEffect(() => {
    if (!editingPhoto || !stageCanvasRef.current || !processorRef.current) return
    let disposed = false
    void loadImage(editingPhoto.data).then((image) => {
      if (disposed || !stageCanvasRef.current || !processorRef.current) return
      processorRef.current.render(
        image,
        stageCanvasRef.current,
        showOriginal ? ORIGINAL_FILTER_ID : editingPhoto.filterId,
        showOriginal ? 0 : editingPhoto.intensity,
        1500,
        41,
        showOriginal ? DEFAULT_PHOTO_ADJUSTMENTS : editingPhoto.adjustments ?? DEFAULT_PHOTO_ADJUSTMENTS,
      )
    }).catch(() => setExportError('This captured photo could not be prepared for editing.'))
    return () => { disposed = true }
  }, [editingPhoto, showOriginal])

  const selectFilter = useCallback((filterId: string) => {
    setSelectedFilterId(filterId)
    setShowOriginal(false)
    if (filterId !== ORIGINAL_FILTER_ID) {
      setRecentFilters((current) => [filterId, ...current.filter((item) => item !== filterId)].slice(0, 12))
    }
    if (editingId) {
      setPhotos((current) => current.map((photo) => photo.id === editingId
        ? { ...photo, filterId, intensity: filterId === ORIGINAL_FILTER_ID ? 1 : intensity / 100 }
        : photo))
    }
    if (filterId === ORIGINAL_FILTER_ID) setIntensity(100)
  }, [editingId, intensity])

  const updateIntensity = useCallback((value: number) => {
    setIntensity(value)
    if (editingId) {
      setPhotos((current) => current.map((photo) => photo.id === editingId ? { ...photo, intensity: value / 100 } : photo))
    }
  }, [editingId])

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
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setCameraError('The browser could not prepare a photo. Try restarting the camera.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    if (flashEnabled) {
      const flash = context.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * 0.06, canvas.width / 2, canvas.height / 2, canvas.width * 0.78)
      flash.addColorStop(0, 'rgba(255,251,238,.36)')
      flash.addColorStop(1, 'rgba(255,241,209,.04)')
      context.fillStyle = flash
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    const createdAt = Date.now()
    const id = `${createdAt}-${Math.random().toString(36).slice(2, 8)}`
    const photo: Photo = {
      id,
      data: canvas.toDataURL('image/jpeg', 0.94),
      filterId: selectedFilterId,
      intensity: intensity / 100,
      adjustments: { ...adjustments },
      createdAt,
    }
    const evictedId = photos.length >= MAX_PHOTOS ? photos[photos.length - 1]?.id : undefined
    setPhotos((current) => [photo, ...current].slice(0, MAX_PHOTOS))
    setStripPhotoIds((current) => {
      const available = evictedId ? current.filter((selected) => selected !== evictedId) : current
      return available.length < 9 ? [...available, id] : available
    })
    setEditingId(id)
    setShowOriginal(false)
    setExportError('')
    setFlashVisible(true)
    if (flashTimeoutRef.current !== null) window.clearTimeout(flashTimeoutRef.current)
    flashTimeoutRef.current = window.setTimeout(() => setFlashVisible(false), 150)
  }, [adjustments, flashEnabled, intensity, photos, selectedFilterId])

  useEffect(() => {
    if (countdown === null) return
    if (countdown === 0) {
      setCountdown(null)
      capturePhoto()
      return
    }
    const timeout = window.setTimeout(() => setCountdown((current) => current === null ? null : current - 1), 1000)
    return () => window.clearTimeout(timeout)
  }, [capturePhoto, countdown])

  const beginCountdown = () => {
    if (!cameraActive || editingPhoto) return
    setCameraError('')
    setCountdown(timerSeconds)
  }

  const switchCamera = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user'
    void startCamera(nextMode)
  }

  const retake = () => {
    if (editingId) {
      setPhotos((current) => current.filter((photo) => photo.id !== editingId))
      setStripPhotoIds((current) => current.filter((id) => id !== editingId))
    }
    setEditingId(null)
    setShowOriginal(false)
    setExportError('')
    if (!cameraActive) void startCamera(facingMode)
  }

  const downloadPhoto = async (photo: Photo) => {
    setExportError('')
    try {
      const image = await loadImage(photo.data)
      const canvas = document.createElement('canvas')
      createFilterProcessor().render(image, canvas, photo.filterId, photo.intensity, Number.POSITIVE_INFINITY, 41, photo.adjustments)
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error('The image could not be encoded.')), 'image/jpeg', 0.96)
      })
      downloadBlob(blob, `ella-memory-${photo.createdAt}.jpg`)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'This photo could not be downloaded.')
    }
  }

  const clearPhotos = () => {
    setPhotos([])
    setStripPhotoIds([])
    setEditingId(null)
    setExportError('')
  }

  const removePhoto = (id: string) => {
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

  const displayedError = cameraError || exportError
  const isEditing = Boolean(editingPhoto)

  return (
    <main className="garden-page min-h-screen pb-20 text-ivory-50">
      <Navigation visible={navigationVisible} />
      <section className={`mx-auto max-w-7xl px-5 transition-[padding] duration-300 motion-reduce:transition-none md:px-8 ${navigationVisible ? 'pt-28' : 'pt-8'}`}>
        <div className="mb-5 flex justify-center">
          <button
            type="button"
            onClick={() => setNavigationVisible((visible) => !visible)}
            aria-controls="site-navigation"
            aria-pressed={!navigationVisible}
            aria-label={navigationVisible ? 'Hide navigation' : 'Show navigation'}
            title={navigationVisible ? 'Hide navigation' : 'Show navigation'}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/25 bg-plum-900/70 px-4 text-xs text-lavender-300 shadow-sm transition hover:border-gold-400/60 hover:text-gold-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
          >
            {navigationVisible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{navigationVisible ? 'Hide navigation' : 'Show navigation'}</span>
          </button>
        </div>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-gold-400"><Sparkles className="h-4 w-4" /> A little keepsake</p>
            <h1 className="font-serif text-5xl md:text-6xl">Photo booth</h1>
            <p className="mt-3 text-lg text-lavender-300">A little keepsake, made together.</p>
          </div>
          <p className="max-w-sm text-sm leading-6 text-lavender-300">Your photos stay in this browser session. They are never uploaded, and clearing them removes them from the booth.</p>
        </div>

        <div className="space-y-12">
          <section aria-label="Camera" className="mx-auto w-full max-w-[960px] space-y-5">
            <div className="overflow-hidden rounded-2xl border border-gold-400/25 bg-plum-900 shadow-[0_24px_70px_rgba(13,7,18,.35)]">
              <div className="relative aspect-[4/3] min-h-[270px] w-full overflow-hidden bg-[linear-gradient(145deg,#35204F,#24152F_68%)] sm:aspect-video sm:min-h-[440px]">
                <video ref={videoRef} playsInline muted aria-hidden="true" className="pointer-events-none absolute h-px w-px opacity-0" />
                <canvas ref={stageCanvasRef} role="img" aria-label={isEditing ? 'Edited photograph preview' : 'Live camera preview'} className={`absolute inset-0 h-full w-full object-contain ${cameraActive || isEditing ? 'block' : 'hidden'}`} />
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
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center md:p-8">
                    <span className="mb-5 grid h-16 w-16 place-items-center rounded-full border border-gold-400/35 bg-emerald-800/35">
                      <Camera className="h-8 w-8 text-gold-400" strokeWidth={1.3} />
                    </span>
                    <h2 className="font-serif text-2xl md:text-3xl">{cameraBusy ? 'Waking up the camera…' : 'Ready for your moment?'}</h2>
                    <p className="mt-2 max-w-md text-sm leading-6 text-lavender-300">Camera access begins only when you press the button. Your photos stay on this device.</p>
                    <button type="button" disabled={cameraBusy} onClick={() => void startCamera()} className="mt-5 min-h-12 rounded-full bg-gold-400 px-7 font-semibold text-purple-800 transition hover:bg-[#e8d4a2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-50">
                      {cameraBusy ? 'Starting…' : 'Open camera'}
                    </button>
                  </div>
                )}
                {countdown !== null && (
                  <div className="absolute inset-0 z-10 grid place-items-center bg-plum-900/35 font-serif text-8xl text-ivory-50" aria-live="assertive" aria-atomic="true">
                    {countdown || 'Smile'}
                  </div>
                )}
                {flashVisible && <div aria-hidden="true" className="absolute inset-0 z-20 bg-white transition-opacity duration-150" />}
                {(cameraActive || isEditing) && (
                  <div className="absolute bottom-3 left-3 right-3 z-[1] flex items-center justify-between gap-3">
                    <span className="max-w-[72%] truncate rounded-full bg-plum-900/75 px-3 py-1.5 text-xs text-ivory-50">
                      {isEditing ? 'Editing your photo' : selectedFilter ? `${selectedFilter.name} · ${intensity}%` : 'Original photo'}
                    </span>
                    {isEditing && <span className="rounded-full bg-emerald-800/80 px-3 py-1.5 text-xs text-ivory-50">Saved locally</span>}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 border-t border-gold-400/20 bg-plum-900 px-4 py-4 sm:justify-between sm:px-5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCompositionGrid((visible) => !visible)}
                    disabled={!cameraActive && !isEditing}
                    aria-pressed={showCompositionGrid}
                    aria-label={`${showCompositionGrid ? 'Hide' : 'Show'} 2 by 2 composition grid`}
                    className={`inline-flex h-11 items-center gap-2 rounded-full border px-3 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-35 ${
                      showCompositionGrid
                        ? 'border-gold-400 bg-gold-400 text-purple-800'
                        : 'border-gold-400/35 text-gold-400 hover:bg-gold-400 hover:text-plum-900'
                    }`}
                  >
                    <Grid2X2 aria-hidden="true" className="h-4 w-4" />
                    <span>{showCompositionGrid ? 'Grid on' : 'Grid'}</span>
                  </button>
                  <button type="button" onClick={switchCamera} disabled={!cameraActive || cameraBusy} aria-label={`Switch to ${facingMode === 'user' ? 'rear' : 'front'} camera`} className="grid h-11 w-11 place-items-center rounded-full border border-gold-400/35 text-gold-400 transition hover:bg-gold-400 hover:text-plum-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white disabled:opacity-35">
                    <SwitchCamera className="h-5 w-5" />
                  </button>
                  <button type="button" onClick={() => setFlashEnabled((value) => !value)} aria-pressed={flashEnabled} className={`grid h-11 w-11 place-items-center rounded-full border transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${
                    flashEnabled ? 'border-gold-400 bg-gold-400 text-purple-800' : 'border-gold-400/35 text-gold-400 hover:bg-gold-400 hover:text-plum-900'
                  }`} aria-label={`Flash ${flashEnabled ? 'on' : 'off'}`}>
                    <Sparkles className="h-4 w-4" />
                  </button>
                </div>

                <label className="flex min-h-11 items-center gap-2 rounded-full border border-gold-400/25 px-3 text-xs text-lavender-300">
                  <Timer className="h-4 w-4 text-gold-400" />
                  <span className="sr-only">Capture timer</span>
                  <select value={timerSeconds} onChange={(event) => setTimerSeconds(Number(event.target.value) as 3 | 5 | 10)} className="bg-transparent text-ivory-50 outline-none">
                    <option value="3">3 sec</option><option value="5">5 sec</option><option value="10">10 sec</option>
                  </select>
                </label>

                <button type="button" disabled={!cameraActive || countdown !== null || isEditing} onClick={beginCountdown} aria-label={`Capture photo after ${timerSeconds} seconds`} className="grid h-[4.35rem] w-[4.35rem] place-items-center rounded-full border-[5px] border-ivory-50 bg-gold-400 shadow-[0_0_0_5px_rgba(214,181,109,.18)] transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 focus-visible:outline-offset-4 disabled:opacity-45">
                  <span className="sr-only">Capture photo</span>
                </button>

                <div className="flex items-center gap-2">
                  {cameraActive
                    ? <button type="button" onClick={stopCamera} className="grid h-11 w-11 place-items-center rounded-full border border-gold-400/35 text-gold-400 transition hover:bg-gold-400 hover:text-plum-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white" aria-label="Stop camera"><X className="h-5 w-5" /></button>
                    : <button type="button" onClick={() => void startCamera()} disabled={cameraBusy} className="min-h-11 rounded-full border border-gold-400/35 px-4 text-xs text-gold-400 transition hover:bg-gold-400 hover:text-plum-900 disabled:opacity-35">{cameraBusy ? 'Starting…' : 'Start camera'}</button>}
                  {isEditing && <button type="button" onClick={retake} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ivory-50 px-4 text-xs font-semibold text-purple-800 transition hover:bg-[#e8d4a2]"><RotateCcw className="h-4 w-4" /> Retake</button>}
                </div>
              </div>
            </div>

            {displayedError && (
              <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-pink-100/25 bg-plum-900/80 px-4 py-3 text-sm text-pink-100">
                <span>{displayedError}</span>
                <button type="button" onClick={() => { setCameraError(''); setExportError('') }} aria-label="Dismiss message" className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-white/10"><X className="h-4 w-4" /></button>
              </div>
            )}

            {(cameraActive || isEditing) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-400/15 bg-emerald-800/15 px-4 py-3">
                <div className="flex items-center gap-2 text-sm text-lavender-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" /> {isEditing ? 'Adjust this captured photo' : 'Live filter preview'}
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setShowOriginal((value) => !value)} aria-pressed={showOriginal} className={`min-h-11 rounded-full border px-4 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 ${
                    showOriginal ? 'border-gold-400 bg-gold-400 text-purple-800' : 'border-gold-400/25 text-ivory-50 hover:border-gold-400/65'
                  }`}>
                    {showOriginal ? <><Check className="mr-1 inline h-3.5 w-3.5" /> Original</> : 'Before / after'}
                  </button>
                  {isEditing && <button type="button" onClick={() => editingPhoto && void downloadPhoto(editingPhoto)} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/25 px-4 text-xs text-ivory-50 hover:border-gold-400/65"><Download className="h-3.5 w-3.5" /> Save photo</button>}
                  {isEditing && <button type="button" onClick={() => { setEditingId(null); setShowOriginal(false) }} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/25 px-4 text-xs text-ivory-50 hover:border-gold-400/65"><Check className="h-3.5 w-3.5" /> Done editing</button>}
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-lavender-300">
              <span>Capture up to {MAX_PHOTOS} photos. They stay on this device.</span>
              <span className="inline-flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${cameraActive ? 'bg-emerald-400' : 'bg-lavender-300/50'}`} />
                {cameraActive ? 'Camera is active' : cameraBusy ? 'Starting camera' : 'Camera is off'}
              </span>
            </div>
          </section>

          <section aria-label="Filters and adjustments" className="mx-auto w-full max-w-6xl space-y-7">
            <FilterLibrary
              selectedFilterId={selectedFilterId}
              intensity={intensity}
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
            />
            <details className="overflow-hidden rounded-2xl border border-gold-400/20 bg-plum-900/60">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 sm:px-5">
                <span>
                  <span className="block font-serif text-xl text-ivory-50">Photo adjustments</span>
                  <span className="mt-1 block text-xs text-lavender-300">Brightness, contrast, saturation, warmth, blur, and vignette</span>
                </span>
                <Sparkles aria-hidden="true" className="h-5 w-5 shrink-0 text-gold-400" />
              </summary>
              <div className="border-t border-gold-400/15 px-4 py-5 sm:px-5">
                <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                  {ADJUSTMENT_CONTROLS.map((control) => {
                    const value = adjustments[control.key]
                    const displayValue = control.key === 'blur'
                      ? value.toFixed(1)
                      : `${value > 0 ? '+' : ''}${value}%`
                    const inputId = `adjustment-${control.key}`
                    return (
                      <div key={control.key} className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <label htmlFor={inputId} className="text-sm text-ivory-50">{control.label}</label>
                          <output htmlFor={inputId} className="text-xs tabular-nums text-lavender-300">{displayValue}</output>
                        </div>
                        <input
                          id={inputId}
                          type="range"
                          min={control.min}
                          max={control.max}
                          step={control.step}
                          value={value}
                          onChange={(event) => updateAdjustment(control.key, Number(event.target.value))}
                          className="h-2 w-full cursor-pointer accent-[#D6B56D]"
                        />
                      </div>
                    )
                  })}
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gold-400/15 pt-4">
                  <p className="text-xs text-lavender-300">Adjustments follow this photo into downloads and photo strips.</p>
                  <button type="button" onClick={resetAdjustments} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/30 px-4 text-xs text-lavender-300 transition hover:border-gold-400 hover:text-ivory-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400">
                    <RotateCcw className="h-3.5 w-3.5" /> Reset adjustments
                  </button>
                </div>
              </div>
            </details>
            <div className="rounded-xl border border-gold-400/20 bg-emerald-800/15 p-4 text-sm leading-6 text-lavender-300">
              <p className="flex items-center gap-2 font-semibold text-ivory-50"><Heart className="h-4 w-4 fill-pink-200 text-pink-200" /> Made to stay yours</p>
              <p className="mt-2">All {FILTER_COUNT} looks are rendered in your browser. The camera turns on only when you ask; photos and strip exports are never sent to a server.</p>
            </div>
          </section>

          <section aria-labelledby="gallery-heading" className="mx-auto w-full max-w-6xl rounded-2xl border border-gold-400/15 bg-plum-900/60 p-4 md:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="gallery-heading" className="font-serif text-2xl">Your moments</h2>
                <p className="mt-1 text-xs text-lavender-300">{photos.length} / {MAX_PHOTOS} saved in this page · {stripPhotoIds.length} selected for your strip</p>
              </div>
              <button type="button" disabled={!photos.length} onClick={clearPhotos} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-pink-100/25 px-4 text-xs text-pink-100 transition hover:border-pink-100/60 disabled:opacity-35">
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            </div>
            {photos.length
              ? <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2 sm:gap-4">
                  {photos.map((photo) => {
                    const selected = stripPhotoIds.includes(photo.id)
                    const atSelectionLimit = stripPhotoIds.length >= 9 && !selected
                    const capturedTime = new Date(photo.createdAt).toLocaleTimeString()
                    return (
                      <article key={photo.id} className={`w-52 shrink-0 snap-start overflow-hidden rounded-xl border bg-plum-900 sm:w-60 ${editingId === photo.id ? 'border-gold-400' : 'border-gold-400/20'}`}>
                        <button type="button" onClick={() => editPhoto(photo)} aria-label={`Edit photo captured ${capturedTime}`} className="block aspect-[4/3] w-full overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400">
                          <ProcessedPhoto photo={photo} alt={`Captured moment ${capturedTime}`} className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.03]" />
                        </button>
                        <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                          <span className="min-w-0 truncate text-[10px] text-lavender-300">{capturedTime}</span>
                          <div className="flex items-center gap-0.5">
                            <button type="button" onClick={() => void downloadPhoto(photo)} aria-label="Download photo" className="grid h-11 w-11 place-items-center rounded-full text-gold-400 hover:bg-emerald-800"><Download className="h-3.5 w-3.5" /></button>
                            <button type="button" onClick={() => removePhoto(photo.id)} aria-label="Delete photo" className="grid h-11 w-11 place-items-center rounded-full text-pink-100 hover:bg-emerald-800"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStripPhotoIds((current) => current.includes(photo.id)
                            ? current.filter((id) => id !== photo.id)
                            : current.length < 9 ? [...current, photo.id] : current)}
                          aria-pressed={selected}
                          disabled={atSelectionLimit}
                          className={`min-h-11 w-full border-t border-gold-400/15 px-3 text-xs transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400 disabled:cursor-not-allowed disabled:opacity-45 ${
                            selected ? 'bg-gold-400/10 text-gold-300' : 'text-lavender-300 hover:bg-emerald-800/40 hover:text-ivory-50'
                          }`}
                        >
                          {selected ? 'Selected for strip' : atSelectionLimit ? 'Strip is full' : 'Add to strip'}
                        </button>
                      </article>
                    )
                  })}
                </div>
              : <div className="rounded-xl border border-dashed border-gold-400/20 px-4 py-8 text-center">
                  <ImagePlus className="mx-auto h-7 w-7 text-gold-400/80" />
                  <p className="mt-2 text-sm text-lavender-300">Your captured photos will appear here.</p>
                </div>}
          </section>

          <div className="mx-auto w-full max-w-6xl">
            <StripComposer photos={photos} selectedIds={stripPhotoIds} onSelectionChange={setStripPhotoIds} />
          </div>
        </div>
      </section>
    </main>
  )
}
