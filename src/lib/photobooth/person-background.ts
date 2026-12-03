import { createPersonMaskPixels } from './local-vision'
import type { PersonMask } from './local-vision'

export type PersonBackgroundId =
  | 'background-lavender-studio'
  | 'background-rose-studio'
  | 'background-soft-focus'

export const PERSON_BACKGROUND_PRESETS: ReadonlyArray<{
  id: PersonBackgroundId
  name: string
  color?: string
  blurPixels?: number
}> = [
  { id: 'background-rose-studio', name: 'Rose studio', color: '#704557' },
  { id: 'background-lavender-studio', name: 'Lavender studio', color: '#584969' },
  { id: 'background-soft-focus', name: 'Soft focus', blurPixels: 22 },
]

export class PersonBackgroundComposer {
  private readonly maskCanvas = document.createElement('canvas')
  private readonly foregroundCanvas = document.createElement('canvas')

  render(
    source: CanvasImageSource,
    mask: PersonMask,
    backgroundId: PersonBackgroundId,
    destination: HTMLCanvasElement,
  ): void {
    const width = destination.width
    const height = destination.height
    if (width <= 0 || height <= 0) {
      throw new Error('Background composition requires a non-empty canvas.')
    }

    const destinationContext = destination.getContext('2d')
    const maskContext = this.get2dContext(this.maskCanvas)
    const foregroundContext = this.get2dContext(this.foregroundCanvas)
    if (!destinationContext) {
      throw new Error('The browser could not prepare the background canvas.')
    }

    if (this.maskCanvas.width !== mask.width || this.maskCanvas.height !== mask.height) {
      this.maskCanvas.width = mask.width
      this.maskCanvas.height = mask.height
    }
    if (this.foregroundCanvas.width !== width || this.foregroundCanvas.height !== height) {
      this.foregroundCanvas.width = width
      this.foregroundCanvas.height = height
    }

    const imageData = new ImageData(
      createPersonMaskPixels(mask),
      mask.width,
      mask.height,
    )
    maskContext.putImageData(imageData, 0, 0)
    foregroundContext.save()
    try {
      foregroundContext.clearRect(0, 0, width, height)
      foregroundContext.drawImage(source, 0, 0, width, height)
      foregroundContext.globalCompositeOperation = 'destination-in'
      foregroundContext.drawImage(this.maskCanvas, 0, 0, width, height)
    } finally {
      foregroundContext.restore()
    }

    destinationContext.clearRect(0, 0, width, height)
    const preset = PERSON_BACKGROUND_PRESETS.find((item) => item.id === backgroundId)
    if (!preset) throw new Error('The selected background effect is unavailable.')
    if (preset.blurPixels) {
      const bleed = Math.ceil(preset.blurPixels * 1.5)
      destinationContext.save()
      try {
        destinationContext.filter = `blur(${preset.blurPixels}px)`
        destinationContext.drawImage(
          source,
          -bleed,
          -bleed,
          width + bleed * 2,
          height + bleed * 2,
        )
      } finally {
        destinationContext.restore()
      }
    } else if (preset.color) {
      destinationContext.fillStyle = preset.color
      destinationContext.fillRect(0, 0, width, height)
    }
    destinationContext.drawImage(this.foregroundCanvas, 0, 0)
  }

  private get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    const context = canvas.getContext('2d')
    if (!context) throw new Error('The browser could not prepare a background layer.')
    return context
  }
}
