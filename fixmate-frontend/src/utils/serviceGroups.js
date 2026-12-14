import { searchCatalogue } from './serviceCatalogue.js'

const names = [
  'Plumbing',
  'Electrical',
  'AC & HVAC',
  'Carpentry',
  'Painting',
  'Home Cleaning',
  'Appliance Repair',
  'Roofing & Waterproofing',
  'Pest Control',
  'Home Renovation',
  'Mechanic',
  'Bike Repair & Tyre Puncture',
  'Car Breakdown & Repair',
  'Towing Service',
  'Battery Jumpstart',
  'Emergency Fuel Delivery',
  'Roadside Assistance',
  'Emergency Locksmith',
]
const aliases = [
  'tap leak pipe drain plumber',
  'wiring switch electrician',
  'cooling air conditioner ac repair',
  'wood furniture carpenter',
  'paint walls',
  'clean housekeeping',
  'washer washing fridge refrigerator microwave',
  'roof leaks',
  'bugs termites',
  'remodel',
  'vehicle garage',
  'motorcycle tire flat',
  'engine',
  'tow truck',
  'jump start',
  'petrol diesel',
  'tyre road',
  'key locked',
]
export function artIndex(name) {
  const key = name?.toLowerCase().trim()
  return names.findIndex((n) => n.toLowerCase() === key)
}
export function group(name) {
  const i = artIndex(name)
  return i >= 10 && i <= 16 ? 'Automotive' : i === 2 || i === 6 ? 'Appliances' : 'Home'
}
export function resolveService(categories, category, term = '') {
  const mapped =
    category === 'Cleaning'
      ? /pest/i.test(term)
        ? 'Pest Control'
        : 'Home Cleaning'
      : category === 'AC & Appliances'
        ? /\bac\b|air condition/i.test(term) || !term
          ? 'AC & HVAC'
          : 'Appliance Repair'
        : category
  return [mapped, category]
    .map((name) => categories.find((c) => c.name.toLowerCase() === name?.toLowerCase()))
    .find(Boolean)
}
export function matches(categories, query) {
  const q = query.trim().toLowerCase()
  if (!q) return categories
  const direct = categories.filter((c) =>
    q.split(/\s+/).every((word) =>
      (c.name + ' ' + (aliases[artIndex(c.name)] || ''))
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.startsWith(word)),
    ),
  )
  if (direct.length) return direct
  const hits = searchCatalogue(q)
  const related = new Set(
    hits
      .filter((entry) => entry.score >= hits[0].score - 2)
      .map((entry) => resolveService(categories, entry.category, entry.name)),
  )
  return categories.filter((c) => related.has(c))
}
