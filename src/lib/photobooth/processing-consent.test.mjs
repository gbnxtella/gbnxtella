import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hasPhotoProcessingConsent } from './processing-consent.ts'

test('requires explicit advanced photo processing consent', () => {
  assert.equal(hasPhotoProcessingConsent(null), false)
  assert.equal(hasPhotoProcessingConsent('false'), false)
  assert.equal(hasPhotoProcessingConsent('true'), true)
})
