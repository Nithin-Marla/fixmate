import { useEffect, useRef, useState } from 'react'
import {
  CalendarDays,
  ArrowRight,
  ChevronRight,
  Heart,
  MapPin,
  Search,
  Siren,
  Sparkles,
  MapPinned,
  RefreshCw,
  X,
  House,
  Car,
  AirVent,
  LayoutGrid,
  LocateFixed,
} from 'lucide-react'
import { MapContainer, TileLayer, CircleMarker } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { artIndex, group, matches } from '../utils/serviceGroups'
import ServiceIcon from './ui/ServiceIcon'
import './CustomerHome.css'

const filters = [
  ['All services', LayoutGrid],
  ['Home', House],
  ['Appliances', AirVent],
  ['Automotive', Car],
  ['Saved', Heart],
]
export function Artwork({ name }) {
  const index = artIndex(name)
  if (index < 0) return <ServiceIcon categoryName={name} size={36} />
  const extra = index >= 6,
    i = extra ? index - 6 : index,
    cols = extra ? 4 : 3
  return (
    <span
      aria-hidden
      className="fm-art"
      style={{
        backgroundImage: extra ? 'url(/extra.webp)' : 'url(/services.webp)',
        backgroundSize: cols * 100 + '% ' + (cols - 1) * 100 + '%',
        backgroundPosition:
          ((i % cols) * 100) / (cols - 1) + '% ' + (Math.floor(i / cols) * 100) / (cols - 2) + '%',
      }}
    />
  )
}

const problems = [
  ['Leaking tap', 0],
  ['Blocked drain', 0],
  ['Broken socket', 1],
  ['AC not cooling', 2],
  ['Door won’t close', 3],
  ['Wall needs repainting', 4],
  ['Deep clean', 5],
  ['Washer won’t spin', 6],
  ['Roof leak', 7],
  ['Pest infestation', 8],
  ['Bike puncture', 11],
  ['Car won’t start', 12],
  ['Need a tow', 13],
  ['Flat battery', 14],
  ['Out of fuel', 15],
  ['Flat car tyre', 16],
  ['Locked out', 17],
]

function ServiceFinder({ categories, book }) {
  const dialog = useRef(null)
  const [issue, setIssue] = useState('')
  const options = problems
    .map(([label, index]) => ({
      label,
      service: categories.find((c) => artIndex(c.name) === index),
    }))
    .filter((option) => option.service)
  const selected = options.find((option) => option.label === issue)
  return (
    <>
      <button
        disabled={!options.length}
        onClick={() => {
          setIssue('')
          dialog.current.showModal()
        }}
      >
        <Sparkles size={17} />
        Help me choose
      </button>
      <dialog className="fm-finder" ref={dialog} aria-labelledby="finder-title">
        <div className="fm-line">
          <h2 id="finder-title">What’s happening?</h2>
          <button aria-label="Close suggestions" onClick={() => dialog.current.close()}>
            <X size={19} />
          </button>
        </div>
        <p>Choose a problem to find the right service.</p>
        <div className="fm-problems">
          {options.map(({ label }) => (
            <button key={label} aria-pressed={issue === label} onClick={() => setIssue(label)}>
              {label}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {selected && (
            <button
              className="fm-suggestion"
              onClick={() => {
                dialog.current.close()
                book('scheduled', selected.service.id, issue)
              }}
            >
              <Artwork name={selected.service.name} />
              Continue with {selected.service.name}
              <ArrowRight size={18} />
            </button>
          )}
        </div>
      </dialog>
    </>
  )
}

function LocationCard({ location, change }) {
  const point = location ? [Number(location.latitude), Number(location.longitude)] : null
  const ready =
    point?.every(Number.isFinite) &&
    location.latitude != null &&
    location.longitude != null &&
    point.some(Boolean)
  return (
    <section className="fm-box fm-location">
      <div className="fm-line">
        <h3>Service location</h3>
        <button onClick={change}>{ready ? 'Change' : 'Set location'}</button>
      </div>
      {ready ? (
        <MapContainer
          className="fm-map"
          key={point.join()}
          center={point}
          zoom={15}
          scrollWheelZoom={false}
          dragging={false}
          doubleClickZoom={false}
          zoomControl={false}
          keyboard={false}
          touchZoom={false}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          <CircleMarker
            center={point}
            radius={24}
            pathOptions={{ color: '#1764ff', weight: 1, fillOpacity: 0.15 }}
          />
          <CircleMarker
            center={point}
            radius={9}
            pathOptions={{ color: 'white', fillColor: '#155bfa', weight: 3, fillOpacity: 1 }}
          />
        </MapContainer>
      ) : (
        <button className="fm-noMap" onClick={change}>
          <MapPinned size={40} />
          Choose a pin or use GPS
        </button>
      )}
      <button className="fm-address" onClick={change}>
        <MapPin size={20} />
        <span>
          {location?.name || 'Where do you need help?'}
          <small>{location?.formattedAddress || 'Choose a service address'}</small>
        </span>
        <ChevronRight size={16} />
      </button>
    </section>
  )
}
export function BookingRow({ b, open, again }) {
  const past = ['CANCELLED', 'COMPLETED', 'PAYMENT_PENDING'].includes(b.status)
  return (
    <div className="fm-booking">
      <Artwork name={b.categoryName} />
      <div>
        <strong>
          {b.categoryName} · #{b.id}
        </strong>
        <small>
          {b.partnerName || 'Awaiting assignment'}
          {b.scheduledDate
            ? ' · ' +
              new Date(b.scheduledDate).toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })
            : ''}
        </small>
        <small>
          {b.emergency ? 'Urgent · ' : ''}
          {b.status.replaceAll('_', ' ')}
          {b.totalAmount != null ? ' · ₹' + b.totalAmount : ''}
        </small>
      </div>
      <div className="fm-controls">
        {past && again && (
          <button className="btn btn-secondary btn-sm" onClick={again}>
            Book again
          </button>
        )}
        <button className="btn btn-primary btn-sm" onClick={() => open(b)}>
          {past
            ? b.status !== 'CANCELLED' && b.paymentStatus !== 'SUCCESS'
              ? 'View & pay'
              : 'Details'
            : b.status === 'ON_WAY'
              ? 'Live map'
              : 'Track booking'}
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}
export default function CustomerHome({
  user,
  categories,
  location,
  book,
  change,
  latest,
  recent,
  open,
  goBookings,
  retry,
  error,
}) {
  const key = 'fixmate-saved-' + (user.id ?? user.email)
  const [saved, setSaved] = useState(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(key))
      return Array.isArray(ids) ? ids : []
    } catch {
      return []
    }
  })
  const [filter, setFilter] = useState('All services')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const services = useRef(null)
  function toggle(id) {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id]
    localStorage.setItem(key, JSON.stringify(next))
    setSaved(next)
  }
  function choose(tab) {
    setQuery('')
    setFilter(tab)
    setExpanded(false)
  }
  useEffect(() => {
    function show({ detail }) {
      if (detail === 'Bookings') goBookings()
      else {
        choose(detail === 'Saved' ? 'Saved' : 'All services')
        if (detail === 'Saved') services.current?.scrollIntoView({ behavior: 'smooth' })
        else window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    }
    window.addEventListener('customer-nav', show)
    return () => window.removeEventListener('customer-nav', show)
  }, [goBookings])
  const list = matches(categories, query).filter(
    (c) =>
      filter === 'All services' || (filter === 'Saved' ? saved.includes(c.id) : group(c.name) === filter),
  )
  const compact = !expanded && !query && filter === 'All services'
  const repeat =
    recent && categories.find((c) => c.id === recent.categoryId || c.name === recent.categoryName)
  return (
    <div className="fm-layout">
      <div className="fm-main">
        <section className="fm-banner">
          <div className="fm-greet">Hello, {user.firstName || 'there'} 👋</div>
          <h1>What needs fixing?</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (list.length === 1) book('scheduled', list[0].id)
              else services.current.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            <Search size={21} />
            <input
              type="search"
              aria-label="Search services"
              placeholder="Search for a service or problem"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setFilter('All services')
              }}
            />
            <button aria-label="Find services">
              <ArrowRight size={21} />
            </button>
          </form>
          <div className="fm-fast">
            <button onClick={() => book('scheduled')}>
              <CalendarDays size={17} />
              Schedule a service
            </button>
            <ServiceFinder categories={categories} book={book} />
          </div>
        </section>
        <section ref={services} className="fm-services">
          <div className="fm-line">
            <h2>{query ? 'Search results' : 'Explore services'}</h2>
            {query || filter !== 'All services' ? (
              <button onClick={() => choose('All services')}>
                Clear filters <X size={16} />
              </button>
            ) : (
              list.length > 10 && (
                <button onClick={() => setExpanded(!expanded)}>
                  {expanded ? 'Show less' : 'View all ' + list.length}
                  <ArrowRight size={16} />
                </button>
              )
            )}
          </div>
          <div className="fm-filters">
            {filters.map(([tab, Icon]) => (
              <button key={tab} aria-pressed={filter === tab} onClick={() => choose(tab)}>
                <Icon size={16} />
                {tab}
              </button>
            ))}
          </div>
          <div className="fm-grid">
            {(compact ? list.slice(0, 10) : list).map((c) => (
              <div key={c.id} className="fm-tile">
                <button className="fm-pick" onClick={() => book('scheduled', c.id)}>
                  <Artwork name={c.name} />
                  {c.name}
                </button>
                <button
                  className="fm-heart"
                  aria-label={'Save ' + c.name}
                  aria-pressed={saved.includes(c.id)}
                  onClick={() => toggle(c.id)}
                >
                  <Heart size={16} fill={saved.includes(c.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
            ))}
          </div>
          {!list.length && (
            <div className="fm-box">
              {error ? (
                <button className="btn btn-secondary" onClick={retry}>
                  <RefreshCw size={16} />
                  Retry loading services
                </button>
              ) : !categories.length ? (
                'Loading services…'
              ) : filter === 'Saved' ? (
                'Tap the heart on a service to save it on this device.'
              ) : (
                'No services found. Try another search.'
              )}
            </div>
          )}
        </section>
      </div>
      <div className="fm-rail">
        {latest && (
          <section className="fm-box fm-activity">
            <div className="fm-line">
              <h3>Current booking</h3>
              <button onClick={goBookings}>View all</button>
            </div>
            <BookingRow b={latest} open={open} />
          </section>
        )}
        <LocationCard location={location} change={change} />
        <section className="fm-box fm-urgent">
          <Siren size={26} />
          <div>
            <h3>Need help now?</h3>
            <p>Find the nearest available professional for an urgent repair.</p>
          </div>
          <button onClick={() => book('emergency')}>
            Get urgent help <ArrowRight size={17} />
          </button>
        </section>
        {!latest && repeat && (
          <section className="fm-box fm-activity">
            <h3>Book again</h3>
            <button className="fm-address" onClick={() => book('scheduled', repeat.id)}>
              <Artwork name={repeat.name} />
              {repeat.name}
              <ChevronRight size={17} />
            </button>
          </section>
        )}
        <section className="fm-box fm-short">
          <h3>Quick access</h3>
          <button onClick={change}>
            <LocateFixed size={18} />
            My locations <ChevronRight size={16} />
          </button>
          <button
            onClick={() => {
              choose('Saved')
              services.current.scrollIntoView({ behavior: 'smooth' })
            }}
          >
            <Heart size={18} />
            Saved services ({saved.length})<ChevronRight size={16} />
          </button>
        </section>
      </div>
    </div>
  )
}
