function locationKey(base) {
  let user
  try {
    user = JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    return base + '-guest'
  }
  return base + '-' + (user?.id ?? user?.email ?? 'guest')
}
const selectedKey = () => locationKey('fixmate_selected_location')
export const recentKey = () => locationKey('fixmate_recent_locations')
const MAX_RECENT = 5

/** Load the stored location from localStorage. */
export function getStoredLocation() {
  try {
    const raw = localStorage.getItem(selectedKey())
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

/** Save a location to localStorage (active + recent). */
export function saveStoredLocation(loc) {
  if (!loc || !Number.isFinite(loc.latitude) || !Number.isFinite(loc.longitude)) return
  localStorage.setItem(selectedKey(), JSON.stringify(loc))

  try {
    const recent = JSON.parse(localStorage.getItem(recentKey()) || '[]')
    const filtered = recent.filter(
      (r) =>
        !(Math.abs(r.latitude - loc.latitude) < 0.0001 && Math.abs(r.longitude - loc.longitude) < 0.0001),
    )
    filtered.unshift({
      name: loc.name,
      formattedAddress: loc.formattedAddress || null,
      latitude: loc.latitude,
      longitude: loc.longitude,
      timestamp: Date.now(),
    })
    localStorage.setItem(recentKey(), JSON.stringify(filtered.slice(0, MAX_RECENT)))
  } catch {
    /* ignore */
  }
}

/** Clear the stored location from localStorage. */
export function clearStoredLocation() {
  localStorage.removeItem(selectedKey())
}
