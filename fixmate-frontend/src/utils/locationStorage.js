const STORAGE_KEY = 'fixmate_selected_location'
export const RECENT_KEY = 'fixmate_recent_locations'
const MAX_RECENT = 5

/** Load the stored location from localStorage. */
export function getStoredLocation() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/** Save a location to localStorage (active + recent). */
export function saveStoredLocation(loc) {
  if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(loc))

  try {
    const recent = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    const filtered = recent.filter(
      (r) => !(Math.abs(r.latitude - loc.latitude) < 0.0001 && Math.abs(r.longitude - loc.longitude) < 0.0001)
    )
    filtered.unshift({
      name: loc.name,
      formattedAddress: loc.formattedAddress || null,
      latitude: loc.latitude,
      longitude: loc.longitude,
      timestamp: Date.now()
    })
    localStorage.setItem(RECENT_KEY, JSON.stringify(filtered.slice(0, MAX_RECENT)))
  } catch { /* ignore */ }
}

/** Clear the stored location from localStorage. */
export function clearStoredLocation() {
  localStorage.removeItem(STORAGE_KEY)
}
