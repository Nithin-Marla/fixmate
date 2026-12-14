import test from 'node:test'
import assert from 'node:assert/strict'
import { getBrowserPosition } from '../src/utils/location.js'

test('requests fresh device coordinates and returns reported accuracy', async (t) => {
  t.mock.getter(globalThis, 'navigator', () => ({
    geolocation: {
      getCurrentPosition(success, failure, options) {
        assert.equal(options.enableHighAccuracy, true)
        assert.equal(options.maximumAge, 0)
        success({ coords: { latitude: 12, longitude: 77, accuracy: 26 } })
      },
    },
  }))
  assert.deepEqual(await getBrowserPosition(), {
    success: true,
    coords: { latitude: 12, longitude: 77 },
    accuracy: 26,
  })
})

test('reports blocked permission and timeout without using a default position', async (t) => {
  let code = 1
  t.mock.getter(globalThis, 'navigator', () => ({
    geolocation: {
      getCurrentPosition(success, fail) {
        fail({ code })
      },
    },
  }))
  const result = await getBrowserPosition()
  assert.equal(result.success, false)
  assert.match(result.error, /blocked/i)
  code = 3
  assert.match((await getBrowserPosition()).error, /timed out/i)
})
