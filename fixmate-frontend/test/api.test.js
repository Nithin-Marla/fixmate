import assert from 'node:assert/strict'
import { beforeEach, afterEach, test } from 'node:test'
import { fetchWithAuth } from '../src/api.js'
import { saveStoredLocation, getStoredLocation } from '../src/utils/locationStorage.js'

const originalFetch = globalThis.fetch
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
let storage

beforeEach(() => {
  const items = new Map([['token', 'original'], ['user', 'profile']])
  storage = {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value),
    removeItem: key => items.delete(key),
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
})

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage)
  else delete globalThis.localStorage
})

test('only login and registration omit credentials', async () => {
  const sent = []
  globalThis.fetch = async (_, options) => {
    sent.push(options.headers.Authorization)
    return new Response('{}')
  }
  for (const path of ['authenticate', 'register', 'email', 'account', 'me']) {
    await fetchWithAuth('/auth/' + path)
  }
  assert.deepEqual(sent, [undefined, undefined, 'Bearer original', 'Bearer original', 'Bearer original'])
})

test('an unauthorized request clears the rejected session', async () => {
  globalThis.fetch = async () => new Response(null, { status: 401 })
  await assert.rejects(fetchWithAuth('/auth/me'), { status: 401 })
  assert.equal(storage.getItem('token'), null)
  assert.equal(storage.getItem('user'), null)
})

test('access denial and failed login preserve the current session', async () => {
  globalThis.fetch = async () => new Response(null, { status: 403 })
  await assert.rejects(fetchWithAuth('/admin/customers'), { status: 403 })
  globalThis.fetch = async () => new Response(null, { status: 401 })
  await assert.rejects(fetchWithAuth('/auth/authenticate'), { status: 401 })
  assert.equal(storage.getItem('token'), 'original')
})

test('a delayed 401 cannot clear a newer session', async () => {
  globalThis.fetch = async () => {
    storage.setItem('token', 'new')
    return new Response(null, { status: 401 })
  }
  await assert.rejects(fetchWithAuth('/auth/me'), { status: 401 })
  assert.equal(storage.getItem('token'), 'new')
})

test('coordinates on the equator or prime meridian are valid', () => {
  const point = { latitude: 0, longitude: 0 }
  saveStoredLocation(point)
  assert.deepEqual(getStoredLocation(), point)
})

test('switching accounts keeps the selected location private to each account',()=>{
 storage.setItem('user',JSON.stringify({id:1}))
 const point={latitude:17.4,longitude:78.5}
 saveStoredLocation(point)
 storage.setItem('user',JSON.stringify({id:2}))
 assert.equal(getStoredLocation(),null)
 storage.setItem('user',JSON.stringify({id:1}))
 assert.deepEqual(getStoredLocation(),point)
})
