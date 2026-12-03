import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getPhotoRenderSource } from './photo-render-source.ts'

test('renders the captured composite instead of the before image', () => {
  const photo = {
    data: 'data:image/jpeg;base64,composited-effects',
    originalData: 'data:image/jpeg;base64,raw-camera-frame',
  }

  assert.equal(getPhotoRenderSource(photo), photo.data)
})
