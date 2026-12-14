import { useState, useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { API_URL, fetchWithAuth } from '../api'
import './LiveTrackingMap.css'

function point(lat, lng) {
  return Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    (lat || lng)
    ? L.latLng(lat, lng)
    : null
}
function icon(label, color) {
  return L.divIcon({
    className: 'fm-marker',
    html: '<span style="background:' + color + '">' + label + '</span>',
    iconSize: [44, 30],
    iconAnchor: [22, 15],
  })
}
const home = icon('You', '#185be0'),
  pro = icon('Pro', '#00745e')
function Fit({ destination, partner }) {
  const map = useMap()
  useEffect(() => {
    if (partner) map.fitBounds([destination, partner], { padding: [45, 45], maxZoom: 16 })
    else map.setView(destination, 15)
  }, [map, destination, partner])
  return null
}
export default function LiveTrackingMap({ booking }) {
  const [fix, setFix] = useState(null)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(Date.now)
  const destination = useMemo(
    () => point(booking.customerLatitude, booking.customerLongitude),
    [booking.customerLatitude, booking.customerLongitude],
  )
  const partner = useMemo(
    () => fix?.position || point(booking.partnerLatitude, booking.partnerLongitude),
    [fix, booking.partnerLatitude, booking.partnerLongitude],
  )
  useEffect(() => {
    let closed = false,
      stream
    const timer = setInterval(() => setNow(Date.now()), 10000)
    async function connect() {
      try {
        setError(false)
        const { data } = await fetchWithAuth('/bookings/' + booking.id + '/tracking/stream', {
          method: 'POST',
        })
        if (closed) return
        const url = data.data?.url
        if (!url?.startsWith('/bookings/tracking/stream/')) throw new Error('Unavailable')
        stream = new EventSource(API_URL + url)
        stream.addEventListener('location-update', (event) => {
          try {
            const { latitude, longitude } = JSON.parse(event.data)
            const position = point(latitude, longitude)
            if (position) {
              setFix({ position, time: Date.now() })
              setError(false)
            }
          } catch {
            setError(true)
          }
        })
        stream.onerror = () => {
          stream.close()
          setError(true)
        }
      } catch {
        if (!closed) setError(true)
      }
    }
    connect()
    return () => {
      closed = true
      stream?.close()
      clearInterval(timer)
    }
  }, [booking.id, attempt])
  const fresh = fix && !error && now - fix.time < 60000
  return (
    <section className="fm-tracker">
      <strong>{booking.partnerName || 'Your professional'} is on the way</strong>
      {destination ? (
        <MapContainer center={destination} zoom={15} scrollWheelZoom={false} style={{ height: 245 }}>
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <Fit destination={destination} partner={partner} />
          <Marker position={destination} icon={home}>
            <Popup>Service address</Popup>
          </Marker>
          {partner && (
            <Marker position={partner} icon={pro}>
              <Popup>
                {booking.partnerName} · {fresh ? 'Live' : 'Last known position'}
              </Popup>
            </Marker>
          )}
        </MapContainer>
      ) : (
        <p>Service address coordinates unavailable.</p>
      )}
      <div role="status">
        {fresh ? 'Live GPS' : partner ? 'Last known position' : 'Waiting for GPS'}
        {fix && ' · Received ' + new Date(fix.time).toLocaleTimeString()}
      </div>
      {destination && partner && (
        <small>{(destination.distanceTo(partner) / 1000).toFixed(1)} km straight-line distance</small>
      )}
      {error && (
        <div>
          Tracking disconnected.{' '}
          <button className="btn btn-secondary btn-sm" onClick={() => setAttempt((n) => n + 1)}>
            Reconnect
          </button>
        </div>
      )}
    </section>
  )
}
