// Shared location utilities used by both the Customer and Service Partner
// dashboards. Keeping validation + browser GPS in one place means the two
// flows can never drift apart.

// Parse a latitude string: must be a finite number in [-90, 90].
export const parseLatitude = (value) => {
  const trimmed = String(value ?? '').trim()
  if (trimmed === '') {
    return { value: null, error: 'Please enter a latitude.' }
  }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) {
    return { value: null, error: 'Latitude must be a valid number.' }
  }
  if (n < -90 || n > 90) {
    return { value: null, error: 'Latitude must be between -90 and 90.' }
  }
  return { value: n, error: null }
}

// Parse a longitude string: must be a finite number in [-180, 180].
export const parseLongitude = (value) => {
  const trimmed = String(value ?? '').trim()
  if (trimmed === '') {
    return { value: null, error: 'Please enter a longitude.' }
  }
  const n = Number(trimmed)
  if (!Number.isFinite(n)) {
    return { value: null, error: 'Longitude must be a valid number.' }
  }
  if (n < -180 || n > 180) {
    return { value: null, error: 'Longitude must be between -180 and 180.' }
  }
  return { value: n, error: null }
}

// Validate a full pending location. Returns { latitude, longitude } or an
// error string naming the first invalid field.
export const validateLocation = (latValue, lonValue) => {
  const lat = parseLatitude(latValue)
  if (lat.error) return { error: lat.error }
  const lon = parseLongitude(lonValue)
  if (lon.error) return { error: lon.error }
  return { latitude: lat.value, longitude: lon.value, error: null }
}

// A fresh fix is important when a customer moves between service addresses.
export async function getBrowserPosition() {
  if (!navigator.geolocation) {
    return {
      success: false,
      error: 'Location is unavailable in this browser. Search or tap the map instead.',
    }
  }
  try {
    const { coords } = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      })
    })
    const { latitude, longitude, accuracy } = coords
    return { success: true, coords: { latitude, longitude }, accuracy }
  } catch (err) {
    const messages = {
      1: 'Location blocked. Allow Location in site settings and turn on device location services, then retry.',
      2: 'Your device could not determine your location. Check location services and Wi-Fi, or place a pin.',
      3: 'Location timed out. Retry or tap the map to place your pin.',
    }
    return {
      success: false,
      error: messages[err?.code] || 'Location unavailable. Retry or choose a point on the map.',
    }
  }
}
