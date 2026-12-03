import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LOCAL_FACE_EFFECT_IDS,
  LOCAL_BACKGROUND_EFFECT_IDS,
  LOCAL_PHOTO_EFFECTS_CATALOG,
  UNSUPPORTED_ADVANCED_EFFECT_IDS,
} from './effect-registry.ts'

test('local-only registry reports all server effects unavailable', () => {
  assert.equal(LOCAL_PHOTO_EFFECTS_CATALOG.effects.length, 9)
  assert.equal(LOCAL_PHOTO_EFFECTS_CATALOG.unavailableEffects.length, UNSUPPORTED_ADVANCED_EFFECT_IDS.length)

  for (const id of UNSUPPORTED_ADVANCED_EFFECT_IDS) {
    const effect = LOCAL_PHOTO_EFFECTS_CATALOG.unavailableEffects.find((item) => item.id === id)
    assert.equal(effect?.available, false)
    assert.equal(effect?.processingType, 'advanced')
    assert.equal(effect?.privacy, 'browser-local')
  }
})

test('unsupported advanced effects cannot claim export compatibility', () => {
  for (const effect of LOCAL_PHOTO_EFFECTS_CATALOG.unavailableEffects) {
    assert.equal(effect.exportCompatible, false)
    assert.equal(effect.implementationStatus, 'unsupported')
  }
})

test('local face accessories have stable IDs and face landmark capabilities', () => {
  for (const id of LOCAL_FACE_EFFECT_IDS) {
    const effect = LOCAL_PHOTO_EFFECTS_CATALOG.effects.find((item) => item.id === id)
    assert.ok(effect)
    assert.equal(effect.category, 'Face Accessories')
    assert.equal(effect.processingType, 'realtime')
    assert.equal(effect.execution, 'canvas')
    assert.equal(effect.privacy, 'browser-local')
    assert.equal(effect.available, true)
    assert.equal(effect.exportCompatible, true)
    assert.deepEqual(effect.requiredCapabilities, ['face-landmarks'])
  }
})

test('local background effects have stable IDs and segmentation capabilities', () => {
  for (const id of LOCAL_BACKGROUND_EFFECT_IDS) {
    const effect = LOCAL_PHOTO_EFFECTS_CATALOG.effects.find((item) => item.id === id)
    assert.ok(effect)
    assert.equal(effect.category, 'Background')
    assert.equal(effect.processingType, 'realtime')
    assert.equal(effect.execution, 'canvas')
    assert.equal(effect.privacy, 'browser-local')
    assert.equal(effect.available, true)
    assert.equal(effect.exportCompatible, true)
    assert.deepEqual(effect.requiredCapabilities, ['person-segmentation'])
  }
})

test('all nine new local IDs are unique and server-only IDs remain unavailable', () => {
  const localIds = LOCAL_PHOTO_EFFECTS_CATALOG.effects.map((effect) => effect.id)
  assert.equal(new Set(localIds).size, localIds.length)
  assert.deepEqual(
    [
      ...LOCAL_FACE_EFFECT_IDS,
      ...LOCAL_BACKGROUND_EFFECT_IDS,
    ].sort(),
    [
      'background-lavender-studio',
      'background-rose-studio',
      'background-soft-focus',
      'face-bunny-ears',
      'face-cat-ears',
      'face-crown',
      'face-dog-nose',
      'face-heart-glasses',
      'face-sparkles',
    ],
  )
  assert.equal(
    LOCAL_PHOTO_EFFECTS_CATALOG.unavailableEffects.every((effect) =>
      UNSUPPORTED_ADVANCED_EFFECT_IDS.includes(effect.id),
    ),
    true,
  )
})

test('registry IDs map to existing local renderer names', () => {
  const mappings = {
    'face-bunny-ears': 'bunny-ears',
    'face-cat-ears': 'cat-ears',
    'face-crown': 'crown',
    'face-dog-nose': 'dog-nose',
    'face-heart-glasses': 'heart-glasses',
    'face-sparkles': 'sparkles',
    'background-rose-studio': 'background-rose-studio',
    'background-lavender-studio': 'background-lavender-studio',
    'background-soft-focus': 'background-soft-focus',
  }

  for (const [id, rendererId] of Object.entries(mappings)) {
    assert.equal(
      LOCAL_PHOTO_EFFECTS_CATALOG.effects.find((effect) => effect.id === id)?.rendererId,
      rendererId,
    )
  }
})
