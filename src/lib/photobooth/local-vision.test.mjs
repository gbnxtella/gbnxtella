import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPersonMaskPixels, hasRequiredLocalVisionResults } from './local-vision.ts'

test('requires a person mask before a background-only effect is ready', () => {
  assert.equal(hasRequiredLocalVisionResults(null, null, false, true), false)
  assert.equal(
    hasRequiredLocalVisionResults(null, { width: 1, height: 1, confidence: new Float32Array([1]) }, false, true),
    true,
  )
})

test('requires both landmarks and a person mask when both effects are active', () => {
  const landmarks = [{ x: 0.5, y: 0.5 }]
  const mask = { width: 1, height: 1, confidence: new Float32Array([1]) }

  assert.equal(hasRequiredLocalVisionResults(landmarks, null, true, true), false)
  assert.equal(hasRequiredLocalVisionResults(null, mask, true, true), false)
  assert.equal(hasRequiredLocalVisionResults(landmarks, mask, true, true), true)
})

test('creates a soft alpha mask from person confidence scores', () => {
  const rgba = createPersonMaskPixels({
    width: 3,
    height: 1,
    confidence: new Float32Array([0.2, 0.5, 0.9]),
  })

  assert.deepEqual(
    [rgba[3], rgba[7], rgba[11]],
    [0, 128, 255],
  )
  assert.deepEqual(
    [rgba[0], rgba[1], rgba[2], rgba[4], rgba[5], rgba[6]],
    [255, 255, 255, 255, 255, 255],
  )
})

test('rejects malformed or out-of-range segmentation masks', () => {
  assert.throws(
    () => createPersonMaskPixels({ width: 2, height: 1, confidence: new Float32Array([0.5]) }),
    /invalid dimensions/,
  )
  assert.throws(
    () => createPersonMaskPixels({ width: 1, height: 1, confidence: new Float32Array([Number.NaN]) }),
    /confidence values/,
  )
  assert.throws(
    () => createPersonMaskPixels({ width: 1, height: 1, confidence: new Float32Array([0.5]) }, 1.5),
    /between 0 and 1/,
  )
})
