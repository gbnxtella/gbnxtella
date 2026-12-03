export type FaceAccessoryId =
  | 'bunny-ears'
  | 'cat-ears'
  | 'crown'
  | 'dog-nose'
  | 'heart-glasses'
  | 'sparkles'

export interface FaceLandmark {
  x: number
  y: number
}

type Point = { x: number; y: number }

function landmarkPoint(
  landmarks: readonly FaceLandmark[],
  index: number,
  width: number,
  height: number,
): Point | null {
  const landmark = landmarks[index]
  if (!landmark || !Number.isFinite(landmark.x) || !Number.isFinite(landmark.y)) {
    return null
  }
  return { x: landmark.x * width, y: landmark.y * height }
}

function drawHeart(
  context: CanvasRenderingContext2D,
  center: Point,
  size: number,
): void {
  context.beginPath()
  context.moveTo(center.x, center.y + size * 0.43)
  context.bezierCurveTo(
    center.x - size * 1.15,
    center.y - size * 0.18,
    center.x - size * 0.52,
    center.y - size * 0.92,
    center.x,
    center.y - size * 0.43,
  )
  context.bezierCurveTo(
    center.x + size * 0.52,
    center.y - size * 0.92,
    center.x + size * 1.15,
    center.y - size * 0.18,
    center.x,
    center.y + size * 0.43,
  )
  context.fill()
  context.stroke()
}

function drawSparkle(
  context: CanvasRenderingContext2D,
  center: Point,
  size: number,
): void {
  context.beginPath()
  context.moveTo(center.x, center.y - size)
  context.quadraticCurveTo(center.x + size * 0.08, center.y - size * 0.08, center.x + size, center.y)
  context.quadraticCurveTo(center.x + size * 0.08, center.y + size * 0.08, center.x, center.y + size)
  context.quadraticCurveTo(center.x - size * 0.08, center.y + size * 0.08, center.x - size, center.y)
  context.quadraticCurveTo(center.x - size * 0.08, center.y - size * 0.08, center.x, center.y - size)
  context.fill()
}

export function drawFaceAccessory(
  context: CanvasRenderingContext2D,
  landmarks: readonly FaceLandmark[],
  accessory: FaceAccessoryId,
  width: number,
  height: number,
): boolean {
  const leftEye = landmarkPoint(landmarks, 33, width, height)
  const rightEye = landmarkPoint(landmarks, 263, width, height)
  const forehead = landmarkPoint(landmarks, 10, width, height)
  const nose = landmarkPoint(landmarks, 1, width, height)
  if (!leftEye || !rightEye || !forehead || !nose) return false

  const eyeDistance = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y)
  if (!Number.isFinite(eyeDistance) || eyeDistance < 1) return false

  const centerX = (leftEye.x + rightEye.x) / 2
  const centerY = (leftEye.y + rightEye.y) / 2
  const scale = eyeDistance
  context.save()
  context.lineCap = 'round'
  context.lineJoin = 'round'

  if (accessory === 'heart-glasses') {
    const lensSize = scale * 0.34
    context.fillStyle = 'rgba(201, 49, 112, 0.9)'
    context.strokeStyle = 'rgba(255, 246, 250, 0.95)'
    context.lineWidth = Math.max(1.5, scale * 0.055)
    drawHeart(context, leftEye, lensSize)
    drawHeart(context, rightEye, lensSize)
    context.beginPath()
    context.moveTo(leftEye.x + lensSize * 0.9, leftEye.y)
    context.lineTo(rightEye.x - lensSize * 0.9, rightEye.y)
    context.moveTo(leftEye.x - lensSize * 1.8, leftEye.y - lensSize * 0.1)
    context.lineTo(leftEye.x - lensSize * 2.2, leftEye.y - lensSize * 0.35)
    context.moveTo(rightEye.x + lensSize * 1.8, rightEye.y - lensSize * 0.1)
    context.lineTo(rightEye.x + lensSize * 2.2, rightEye.y - lensSize * 0.35)
    context.stroke()
  } else if (accessory === 'crown') {
    const crownWidth = scale * 1.9
    const baseY = forehead.y - scale * 0.18
    const topY = baseY - scale * 0.62
    const left = centerX - crownWidth / 2
    context.fillStyle = '#e8b94f'
    context.strokeStyle = 'rgba(255, 247, 215, 0.95)'
    context.lineWidth = Math.max(1.5, scale * 0.045)
    context.beginPath()
    context.moveTo(left, baseY)
    context.lineTo(left + crownWidth * 0.08, topY + scale * 0.2)
    context.lineTo(left + crownWidth * 0.34, baseY - scale * 0.08)
    context.lineTo(centerX, topY)
    context.lineTo(left + crownWidth * 0.66, baseY - scale * 0.08)
    context.lineTo(left + crownWidth * 0.92, topY + scale * 0.2)
    context.lineTo(left + crownWidth, baseY)
    context.closePath()
    context.fill()
    context.stroke()
    context.fillStyle = '#d94f83'
    for (const x of [left + crownWidth * 0.22, centerX, left + crownWidth * 0.78]) {
      context.beginPath()
      context.arc(x, baseY - scale * 0.2, scale * 0.055, 0, Math.PI * 2)
      context.fill()
    }
  } else if (accessory === 'cat-ears') {
    const earWidth = scale * 0.56
    const earHeight = scale * 0.72
    const baseY = forehead.y - scale * 0.18
    context.fillStyle = '#a76b83'
    context.strokeStyle = 'rgba(255, 246, 250, 0.95)'
    context.lineWidth = Math.max(1.5, scale * 0.045)
    for (const side of [-1, 1]) {
      const baseX = centerX + side * scale * 0.52
      context.beginPath()
      context.moveTo(baseX - earWidth / 2, baseY)
      context.quadraticCurveTo(
        baseX - earWidth * 0.42,
        baseY - earHeight * 0.8,
        baseX + side * earWidth * 0.12,
        baseY - earHeight,
      )
      context.quadraticCurveTo(
        baseX + earWidth * 0.68,
        baseY - earHeight * 0.68,
        baseX + earWidth / 2,
        baseY,
      )
      context.closePath()
      context.fill()
      context.stroke()
    }
  } else if (accessory === 'bunny-ears') {
    const earWidth = scale * 0.3
    const earHeight = scale * 0.94
    const baseY = forehead.y - scale * 0.12
    context.fillStyle = '#fff1f5'
    context.strokeStyle = 'rgba(201, 49, 112, 0.75)'
    context.lineWidth = Math.max(1.5, scale * 0.045)
    for (const side of [-1, 1]) {
      const earX = centerX + side * scale * 0.34
      const earY = baseY - earHeight * 0.48
      context.save()
      context.translate(earX, earY)
      context.rotate(side * 0.13)
      context.beginPath()
      context.ellipse(0, 0, earWidth / 2, earHeight / 2, 0, 0, Math.PI * 2)
      context.fill()
      context.stroke()
      context.fillStyle = '#e69ab3'
      context.beginPath()
      context.ellipse(0, 0, earWidth * 0.22, earHeight * 0.36, 0, 0, Math.PI * 2)
      context.fill()
      context.restore()
    }
  } else if (accessory === 'dog-nose') {
    const size = scale * 0.21
    context.fillStyle = '#3e2630'
    context.beginPath()
    context.moveTo(nose.x - size, nose.y - size * 0.4)
    context.quadraticCurveTo(nose.x, nose.y - size, nose.x + size, nose.y - size * 0.4)
    context.quadraticCurveTo(nose.x + size * 0.9, nose.y + size * 0.72, nose.x, nose.y + size)
    context.quadraticCurveTo(nose.x - size * 0.9, nose.y + size * 0.72, nose.x - size, nose.y - size * 0.4)
    context.fill()
    context.strokeStyle = 'rgba(255, 246, 250, 0.9)'
    context.lineWidth = Math.max(1.2, scale * 0.035)
    context.beginPath()
    context.moveTo(nose.x, nose.y + size * 0.78)
    context.lineTo(nose.x, nose.y + size * 1.45)
    context.moveTo(nose.x, nose.y + size * 1.45)
    context.quadraticCurveTo(nose.x - size * 0.55, nose.y + size * 1.9, nose.x - size, nose.y + size * 1.35)
    context.moveTo(nose.x, nose.y + size * 1.45)
    context.quadraticCurveTo(nose.x + size * 0.55, nose.y + size * 1.9, nose.x + size, nose.y + size * 1.35)
    context.stroke()
  } else if (accessory === 'sparkles') {
    context.fillStyle = '#ffe18d'
    drawSparkle(context, { x: centerX - scale * 1.1, y: centerY - scale * 0.3 }, scale * 0.13)
    drawSparkle(context, { x: centerX + scale * 1.15, y: centerY - scale * 0.55 }, scale * 0.1)
    drawSparkle(context, { x: centerX + scale * 0.85, y: centerY + scale * 0.7 }, scale * 0.08)
  }

  context.restore()
  return true
}
