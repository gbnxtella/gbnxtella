import assert from 'node:assert/strict'
import { test } from 'node:test'
import { drawFaceAccessory } from './face-effects.ts'

function createRecordingContext() {
  const commands = []
  const context = new Proxy({}, {
    get(_target, property) {
      return (...args) => commands.push([property, ...args])
    },
    set() {
      return true
    },
  })
  return { context, commands }
}

function createLandmarks() {
  const landmarks = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }))
  landmarks[33] = { x: 0.4, y: 0.4 }
  landmarks[263] = { x: 0.6, y: 0.4 }
  landmarks[10] = { x: 0.5, y: 0.25 }
  landmarks[1] = { x: 0.5, y: 0.5 }
  return landmarks
}

test('draws face accessories from tracked landmark anchors', () => {
  const { context, commands } = createRecordingContext()
  const drawn = drawFaceAccessory(context, createLandmarks(), 'bunny-ears', 640, 480)

  assert.equal(drawn, true)
  assert.ok(commands.some(([command]) => command === 'ellipse'))
  assert.ok(commands.some(([command]) => command === 'fill'))
})

test('does not draw an accessory without the required face landmarks', () => {
  const { context, commands } = createRecordingContext()
  const drawn = drawFaceAccessory(context, [], 'crown', 640, 480)

  assert.equal(drawn, false)
  assert.deepEqual(commands, [])
})
