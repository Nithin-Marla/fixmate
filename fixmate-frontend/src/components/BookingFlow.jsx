import { useState, useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  CalendarDays,
  ChevronRight,
  Clock3,
  House,
  MapPin,
  LocateFixed,
  Maximize2,
  Plus,
  Siren,
  NotebookTabs,
  Sun,
  Moon,
  Sunrise,
  Search,
  Users,
  LayoutGrid,
  ClipboardCheck,
} from 'lucide-react'
import { Artwork } from './CustomerHome'
import { reverseGeocode } from '../utils/reverseGeocode'
import './BookingFlow.css'

const steps = [
  ['Service', LayoutGrid],
  ['Location', MapPin],
  ['Schedule', CalendarDays],
  ['Choose pro', Users],
  ['Review', ClipboardCheck],
]
export function BookingHeader({ service, step, urgent, changeMode, backTo, locked }) {
  const track = urgent ? [steps[0], steps[1], steps[4]] : steps
  return (
    <div className="bf-head">
      <div className="bf-top">
        {service ? (
          <Artwork name={service} />
        ) : (
          <span className="bf-symbol">
            <CalendarDays />
          </span>
        )}
        <div className="bf-title">
          <small>Book a service</small>
          <strong>{service || 'Choose a service'}</strong>
        </div>
        <div className="bf-mode">
          <button
            type="button"
            aria-pressed={!urgent}
            disabled={locked}
            onClick={() => urgent && changeMode('scheduled')}
          >
            <CalendarDays size={16} />
            Scheduled
          </button>
          <button
            type="button"
            aria-pressed={urgent}
            disabled={locked}
            onClick={() => !urgent && changeMode('emergency')}
          >
            <Siren size={16} />
            Urgent
          </button>
        </div>
      </div>
      <nav className="bf-track" aria-label="Booking progress">
        {track.map(([name, Icon], i) => (
          <button
            key={name}
            disabled={locked || i >= step}
            aria-current={step === i ? 'step' : undefined}
            className={step > i ? 'done' : ''}
            onClick={() => backTo(i)}
          >
            {step > i ? <Check size={15} /> : <Icon size={15} />} {name}
          </button>
        ))}
      </nav>
    </div>
  )
}

const marker = L.divIcon({
  className: 'bf-pin',
  html: '<span></span>',
  iconSize: [38, 46],
  iconAnchor: [19, 45],
})
function Pin({ point, onMove }) {
  useMapEvents({ click: ({ latlng }) => onMove(latlng) })
  return (
    <Marker
      icon={marker}
      draggable
      position={point}
      title="Drag to adjust your service location"
      eventHandlers={{ dragend: (e) => onMove(e.target.getLatLng()) }}
    />
  )
}

export function VisitLocation({
  location,
  saved,
  addresses,
  onMove,
  manage,
  add,
  openMap,
  urgent,
  back,
  next,
  busy,
  edit,
}) {
  const [resolving, setResolving] = useState(false)
  const [draft, setDraft] = useState(null)
  const request = useRef(0)
  useEffect(
    () => () => {
      request.current += 1
    },
    [],
  )
  const point = location ? [Number(location.latitude), Number(location.longitude)] : null
  async function move({ lat, lng }) {
    const id = ++request.current
    setDraft([lat, lng])
    setResolving(true)
    const result = await reverseGeocode(lat, lng)
    if (request.current !== id) return
    onMove(result)
    setDraft(null)
    setResolving(false)
  }
  const disabled = busy || resolving
  return (
    <div className="bf-step">
      <div className="bf-heading">
        <h3>Where do you need help?</h3>
        {saved && (
          <button disabled={disabled} onClick={edit}>
            Edit saved pin
          </button>
        )}
      </div>
      {point ? (
        <div className="bf-place">
          <div className="bf-map">
            <MapContainer
              key={point.join()}
              center={point}
              zoom={16}
              zoomControl={false}
              scrollWheelZoom={false}
              doubleClickZoom={false}
              style={{ height: '100%' }}
            >
              <TileLayer
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              />
              {!busy && <Pin point={draft || point} onMove={move} />}
            </MapContainer>
            <button disabled={disabled} className="bf-expand" onClick={() => openMap('manual')}>
              <Maximize2 size={15} />
              Full map
            </button>
            <span className="bf-hint">{resolving ? 'Finding address…' : 'Tap or drag the pin'}</span>
          </div>
          <div className="bf-address" aria-live="polite">
            <span className="bf-symbol">
              <House size={20} />
            </span>
            <div>
              <strong>
                {resolving ? 'Updating location…' : location.street || location.name || 'Selected pin'}
              </strong>
              <small>{!resolving && location.formattedAddress}</small>
              {!saved && !resolving && <small>Saved as a new address when you continue.</small>}
            </div>
            <Check size={19} color="#078363" aria-label="Selected location" />
          </div>
        </div>
      ) : (
        <button className="bf-start" onClick={() => openMap('manual')}>
          <img src="/photos/19.webp" alt="" />
          <span>
            Find your address<small>Search a street or place a pin on the map</small>
          </span>
          <ChevronRight />
        </button>
      )}
      <div className="bf-tools">
        <button disabled={disabled} onClick={() => openMap('gps')}>
          <LocateFixed />
          Current location
        </button>
        <button disabled={disabled} onClick={manage}>
          <NotebookTabs />
          Saved ({addresses.length})
        </button>
        <button disabled={disabled} onClick={add}>
          <Plus />
          New address
        </button>
      </div>
      <div className="bf-footer">
        <button onClick={back} disabled={disabled}>
          <ArrowLeft size={17} />
          Service
        </button>
        <button
          className="bf-primary"
          disabled={disabled}
          onClick={() => (point ? next() : openMap('manual'))}
        >
          {busy
            ? 'Saving…'
            : !point
              ? 'Choose location'
              : urgent
                ? 'Review urgent request'
                : 'Choose date & time'}
          <ArrowRight size={18} />
        </button>
      </div>
    </div>
  )
}

function localISO(d) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
function shortTime(d) {
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}
const jobs = {
  Electrical: ['Switch or socket', 'Ceiling fan', 'Wiring', 'Lighting'],
  Plumbing: ['Leaking tap', 'Blocked drain', 'Pipe repair', 'Installation'],
  'Home Cleaning': ['Kitchen', 'Bathroom', 'Full home'],
  'AC & HVAC': ['Cooling issue', 'AC service', 'Installation'],
  Carpentry: ['Door repair', 'Furniture assembly', 'Cabinet repair'],
  Painting: ['Touch-up', 'Interior walls', 'Exterior walls'],
}

export function VisitSchedule({ service, date, setDate, notes, setNotes, back, find }) {
  const dateField = useRef(null)
  const [now, setNow] = useState(() => new Date())
  const days = Array.from(
    { length: 6 },
    (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12),
  )
  const [day, setDay] = useState(
    () => date.slice(0, 10) || localISO(days[now.getHours() >= 19 ? 1 : 0]).slice(0, 10),
  )
  const quickHours = [8, 10, 12, 14, 16, 18, 19, 20]
  const [custom, setCustom] = useState(
    () =>
      !!date && (!quickHours.includes(new Date(date).getHours()) || new Date(date).getMinutes() !== 0),
  )
  const outsideRange = !days.some((d) => localISO(d).slice(0, 10) === day)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const valid = date && new Date(date) > now
  const pickDay = (value) => {
    if (value !== day) {
      const next = date && value + date.slice(10)
      setDay(value)
      setDate(next && new Date(next) > now ? next : '')
    }
    setCustom(false)
  }
  const soon = () => {
    const value = localISO(new Date(Date.now() + 3600000))
    setDay(value.slice(0, 10))
    setDate(value)
    setCustom(true)
  }
  function toggleExact() {
    if (!custom && !date) {
      const desired = day + 'T10:00'
      if (new Date(desired) > now) setDate(desired)
      else {
        soon()
        return
      }
    }
    setCustom(!custom)
  }
  const tasks = jobs[service] || ['Call before arrival', 'Ring the doorbell', 'Meet at the gate']
  function toggle(task) {
    const lines = notes.split('\n')
    setNotes(
      lines.includes(task)
        ? lines.filter((s) => s !== task).join('\n')
        : [notes, task].filter(Boolean).join('\n'),
    )
  }
  return (
    <div className="bf-step">
      <div className="bf-heading">
        <h3>Plan your visit</h3>
        <button onClick={soon}>
          <Clock3 size={15} />
          In one hour
        </button>
      </div>
      <div className="bf-days">
        {days.map((d, i) => {
          const value = localISO(d).slice(0, 10)
          return (
            <button key={value} onClick={() => pickDay(value)} aria-pressed={day === value}>
              {i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' })}
              <strong>{d.getDate()}</strong>
              {d.toLocaleDateString('en-US', { month: 'short' })}
            </button>
          )
        })}
        <button
          aria-pressed={outsideRange}
          onClick={() => {
            if (!custom) toggleExact()
            requestAnimationFrame(() => dateField.current?.focus())
          }}
        >
          <CalendarDays />
          Other
        </button>
      </div>
      <div className="bf-heading">
        <b>Preferred arrival time</b>
        <button onClick={toggleExact}>{custom ? 'Show quick times' : 'Pick exact time'}</button>
      </div>
      {custom ? (
        <input
          className="form-input"
          aria-label="Custom date and time"
          type="datetime-local"
          min={localISO(now)}
          ref={dateField}
          value={date}
          onChange={(e) => {
            setDate(e.target.value)
            if (e.target.value) setDay(e.target.value.slice(0, 10))
          }}
        />
      ) : (
        <div className="bf-times">
          {quickHours.map((hour) => {
            const value = day + 'T' + String(hour).padStart(2, '0') + ':00'
            const time = new Date(value)
            const Icon = hour < 12 ? Sunrise : hour < 18 ? Sun : Moon
            return (
              <button
                key={hour}
                disabled={time <= now}
                aria-pressed={value === date}
                onClick={() => setDate(value)}
              >
                <Icon size={16} />
                {shortTime(time)}
              </button>
            )
          })}
        </div>
      )}
      <div className="bf-heading">
        <b>{jobs[service] ? 'What needs attention?' : 'Arrival instructions'}</b>
        <small>Optional</small>
      </div>
      <div className="bf-tasks">
        {tasks.map((task) => {
          const chosen = notes.split('\n').includes(task)
          return (
            <button key={task} aria-pressed={chosen} onClick={() => toggle(task)}>
              {chosen ? <Check size={13} /> : <Plus size={13} />}
              {task}
            </button>
          )
        })}
      </div>
      <textarea
        rows={2}
        aria-label="Service notes"
        className="form-input"
        placeholder="Add details for your professional…"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div className="bf-footer">
        <button onClick={back}>
          <ArrowLeft size={17} />
          Location
        </button>
        <div className="bf-selected" aria-live="polite">
          {valid
            ? new Date(date).toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })
            : 'Select a future time'}
        </div>
        <button className="bf-primary" disabled={!valid} onClick={find}>
          <Search size={16} />
          Find professionals
        </button>
      </div>
    </div>
  )
}
