import test from 'node:test'
import assert from 'node:assert/strict'
import { searchCatalogue } from '../src/utils/serviceCatalogue.js'

test('unmatched searches do not return unrelated services', () => {
  assert.deepEqual(searchCatalogue('zzzz'), [])
  assert.equal(searchCatalogue('leaking tap')[0].category, 'Plumbing')
  assert.equal(searchCatalogue('AC repair')[0].category, 'AC & Appliances')
})
