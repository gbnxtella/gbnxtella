import type {
  FaceLandmarker,
  ImageSegmenter,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'

export interface PersonMask {
  width: number
  height: number
  confidence: Float32Array
}

export interface LocalVisionOptions {
  faceLandmarks?: boolean
  personSegmentation?: boolean
}

export function hasRequiredLocalVisionResults(
  faceLandmarks: readonly unknown[] | null,
  personMask: PersonMask | null,
  needsFaceLandmarks: boolean,
  needsPersonSegmentation: boolean,
): boolean {
  return (
    (!needsFaceLandmarks || Boolean(faceLandmarks?.length)) &&
    (!needsPersonSegmentation || Boolean(personMask))
  )
}

const VISION_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
const FACE_MODEL_URL = '/models/face_landmarker.task'
const PERSON_MODEL_URL = '/models/selfie_segmenter.tflite'

export class LocalVisionSession {
  private lastFaceTimestamp = -1
  private lastSegmentationTimestamp = -1
  private readonly faceLandmarker: FaceLandmarker | null
  private readonly imageSegmenter: ImageSegmenter | null

  private constructor(
    faceLandmarker: FaceLandmarker | null,
    imageSegmenter: ImageSegmenter | null,
  ) {
    this.faceLandmarker = faceLandmarker
    this.imageSegmenter = imageSegmenter
  }

  static async create(options: LocalVisionOptions): Promise<LocalVisionSession> {
    if (!options.faceLandmarks && !options.personSegmentation) {
      throw new Error('Enable at least one local vision task.')
    }

    const vision = await import('@mediapipe/tasks-vision')
    const wasmFiles = await vision.FilesetResolver.forVisionTasks(
      VISION_WASM_URL,
    )
    let faceLandmarker: FaceLandmarker | null = null
    let imageSegmenter: ImageSegmenter | null = null

    try {
      if (options.faceLandmarks) {
        faceLandmarker = await vision.FaceLandmarker.createFromOptions(
          wasmFiles,
          {
            baseOptions: { modelAssetPath: FACE_MODEL_URL },
            runningMode: 'VIDEO',
            numFaces: 1,
            outputFaceBlendshapes: false,
            outputFacialTransformationMatrixes: false,
          },
        )
      }

      if (options.personSegmentation) {
        imageSegmenter = await vision.ImageSegmenter.createFromOptions(
          wasmFiles,
          {
            baseOptions: { modelAssetPath: PERSON_MODEL_URL },
            runningMode: 'VIDEO',
            outputCategoryMask: false,
            outputConfidenceMasks: true,
          },
        )
      }

      return new LocalVisionSession(faceLandmarker, imageSegmenter)
    } catch (error) {
      faceLandmarker?.close()
      imageSegmenter?.close()
      throw error
    }
  }

  detectFace(
    video: HTMLVideoElement,
    timestamp: number,
  ): readonly NormalizedLandmark[] | null {
    if (!this.faceLandmarker) {
      throw new Error('Face landmark detection is not enabled.')
    }

    const nextTimestamp = this.normalizeTimestamp(timestamp, 'face')
    const result = this.faceLandmarker.detectForVideo(video, nextTimestamp)
    return result.faceLandmarks[0] ?? null
  }

  segmentPerson(video: HTMLVideoElement, timestamp: number): PersonMask {
    if (!this.imageSegmenter) {
      throw new Error('Person segmentation is not enabled.')
    }

    const nextTimestamp = this.normalizeTimestamp(timestamp, 'segmentation')
    let personMask: PersonMask | null = null
    this.imageSegmenter.segmentForVideo(video, nextTimestamp, (result) => {
      const mask = result.confidenceMasks?.[0]
      if (!mask) {
        throw new Error('The person segmentation model returned no mask.')
      }

      personMask = {
        width: mask.width,
        height: mask.height,
        confidence: mask.getAsFloat32Array().slice(),
      }
    })

    if (!personMask) {
      throw new Error('The person segmentation model returned no result.')
    }
    return personMask
  }

  close(): void {
    this.faceLandmarker?.close()
    this.imageSegmenter?.close()
  }

  private normalizeTimestamp(timestamp: number, task: 'face' | 'segmentation') {
    if (!Number.isFinite(timestamp)) {
      throw new Error('Vision task timestamps must be finite numbers.')
    }

    const previous =
      task === 'face' ? this.lastFaceTimestamp : this.lastSegmentationTimestamp
    const next = Math.max(timestamp, previous + 1)
    if (task === 'face') {
      this.lastFaceTimestamp = next
    } else {
      this.lastSegmentationTimestamp = next
    }
    return next
  }
}

export function createPersonMaskPixels(
  mask: PersonMask,
  threshold = 0.38,
  feather = 0.24,
): Uint8ClampedArray<ArrayBuffer> {
  if (
    !Number.isInteger(mask.width) ||
    !Number.isInteger(mask.height) ||
    mask.width <= 0 ||
    mask.height <= 0 ||
    mask.confidence.length !== mask.width * mask.height
  ) {
    throw new Error('The person segmentation mask has invalid dimensions.')
  }
  if (
    !Number.isFinite(threshold) ||
    threshold < 0 ||
    threshold > 1 ||
    !Number.isFinite(feather) ||
    feather <= 0 ||
    feather > 1
  ) {
    throw new Error('Mask threshold and feather must be between 0 and 1.')
  }

  const rgba = new Uint8ClampedArray(
    new ArrayBuffer(mask.width * mask.height * 4),
  )
  for (let pixel = 0; pixel < mask.confidence.length; pixel += 1) {
    const confidence = mask.confidence[pixel]
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
      throw new Error('Person segmentation confidence values must be between 0 and 1.')
    }
    const alpha = Math.max(0, Math.min(1, (confidence - threshold) / feather))
    const offset = pixel * 4
    rgba[offset] = 255
    rgba[offset + 1] = 255
    rgba[offset + 2] = 255
    rgba[offset + 3] = Math.round(alpha * 255)
  }
  return rgba
}
