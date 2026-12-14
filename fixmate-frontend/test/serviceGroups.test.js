import test from 'node:test'
import assert from 'node:assert/strict'
import { group, matches, resolveService } from '../src/utils/serviceGroups.js'
const options = [
  'Home Cleaning',
  'AC & HVAC',
  'Appliance Repair',
  'Plumbing',
  'Pest Control',
  'Towing Service',
  'Battery Jumpstart',
].map((name) => ({ name }))
test('service search separates different professionals in one catalogue category', () => {
  for (const [q, name] of [
    ['washing machine', 'Appliance Repair'],
    ['ac repair', 'AC & HVAC'],
    ['leaking tap', 'Plumbing'],
    ['pest control', 'Pest Control'],
    ['tow', 'Towing Service'],
  ]) {
    assert.deepEqual(matches(options, q), [{ name }])
  }
  assert.deepEqual(matches(options, 'zzzz'), [])
})
test('homepage choices resolve to dashboard services', () => {
  assert.equal(resolveService(options, 'Cleaning', 'Deep cleaning').name, 'Home Cleaning')
  assert.equal(resolveService(options, 'AC & Appliances', 'AC not cooling').name, 'AC & HVAC')
  assert.equal(group('Battery Jumpstart'), 'Automotive')
})
