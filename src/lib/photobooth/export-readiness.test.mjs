import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isPhotoReadyForExport } from './export-readiness.ts'

test('allows browser-processed photos to export', () => {
  assert.equal(isPhotoReadyForExport({ processingType: 'realtime' }), true)
})

test('blocks advanced photos while processing or after failure', () => {
  assert.equal(isPhotoReadyForExport({ processingType: 'advanced', processingStatus: 'pending' }), false)
  assert.equal(isPhotoReadyForExport({ processingType: 'advanced', processingStatus: 'error' }), false)
  assert.equal(isPhotoReadyForExport({ processingType: 'advanced' }), false)
})

test('allows advanced photos to export after processing completes', () => {
  assert.equal(isPhotoReadyForExport({ processingType: 'advanced', processingStatus: 'complete' }), true)
})
