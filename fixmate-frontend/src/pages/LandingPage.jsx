import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Search,
  ShieldCheck,
  MapPin,
  X,
  CalendarCheck,
  ChevronRight,
  BriefcaseBusiness,
} from 'lucide-react'
import catalogue, { searchCatalogue } from '../utils/serviceCatalogue'
import './LandingPage.css'

const steps = [
  [
    Search,
    'Choose a service',
    'Search by task or describe a problem, like a leaking tap.',
  ],
  [
    CalendarCheck,
    'Plan your visit',
    'Select your address, a time and an available professional.',
  ],
  [
    MapPin,
    'Track your booking',
    'Follow your professional on the map and review the completed work.',
  ],
]

export default function LandingPage() {
  const dialog = useRef(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(null)
  const [choice, setChoice] = useState(null)
  const results = category
    ? category.services.map((name) => ({ name, category: category.category }))
    : query.trim()
      ? searchCatalogue(query)
      : catalogue.map((item) => ({ name: item.category, group: item }))

  function browse(group) {
    setChoice(null)
    setCategory(group)
    dialog.current.showModal()
  }

  function remember() {
    sessionStorage.setItem('fixmate-booking-category', choice.category)
    sessionStorage.setItem('fixmate-booking-term', choice.name)
  }

  return (
    <main className="market">
      <nav className="frame">
        <a className="wordmark" href="/">
          <img src="/favicon.svg?v=home-tool" alt="" />
          Fix<span>Mate</span>
        </a>
        <a href="#services">Services</a>
        <a href="#how">How it works</a>
        <Link className="partner" to="/register?partner=1">
          <BriefcaseBusiness size={17} /> Become a partner
        </Link>
        <Link to="/login">Log in</Link>
        <Link className="action" to="/register">
          Sign up
        </Link>
      </nav>
      <div className="intro">
        <div className="frame split">
          <div>
            <div className="assurance">
              <ShieldCheck size={18} /> Verified service professionals
            </div>
            <h1>
              Home services,
              <br />
              <span>made simple.</span>
            </h1>
            <p>
              Find and book trusted professionals for repairs, cleaning and
              more, right at your doorstep.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                browse(null)
              }}
            >
              <Search color="#64748b" />
              <input
                aria-label="Search services"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="What do you need help with?"
              />
              <button className="action">Search</button>
            </form>
            <div className="quick">
              Popular
              {['AC repair', 'Plumbing', 'Cleaning'].map((term) => (
                <button
                  key={term}
                  onClick={() => {
                    setQuery(term)
                    browse(null)
                  }}
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
          <div className="portrait">
            <img
              src="/pro.png"
              alt="Home service professional in a blue uniform"
            />
            <div className="tracking">
              <MapPin size={42} />
              <div>
                Live tracking<small>Follow your pro in real time</small>
              </div>
            </div>
          </div>
        </div>
      </div>
      <section className="frame" id="services">
        <header>
          <h2>Explore services</h2>
          <button
            onClick={() => {
              setQuery('')
              browse(null)
            }}
          >
            View all services <ArrowRight size={18} />
          </button>
        </header>
        <div className="tiles">
          {catalogue.map((item, i) => (
            <button key={item.category} onClick={() => browse(item)}>
              <i
                style={{
                  backgroundPosition:
                    (i % 3) * 50 + '% ' + Math.floor(i / 3) * 100 + '%',
                }}
              />
              {item.category}
            </button>
          ))}
        </div>
      </section>
      <section className="frame" id="how">
        <h2>How FixMate works</h2>
        <div>
          {steps.map(([Icon, title, body]) => (
            <article key={title}>
              <Icon color="#175bea" />
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>
      <footer className="frame">
        © {new Date().getFullYear()} FixMate{' '}
        <Link to="/register?partner=1">Become a partner</Link>
      </footer>
      <dialog ref={dialog} aria-labelledby="picker">
        <header>
          <h2 id="picker">
            {choice?.name || category?.category || 'Find a service'}
          </h2>
          <button aria-label="Close" onClick={() => dialog.current.close()}>
            <X />
          </button>
        </header>
        {choice ? (
          <>
            <p>
              Continue with {choice.category} selected. You can review your
              address and schedule before booking.
            </p>
            <Link className="action" to="/login" onClick={remember}>
              Log in to book
            </Link>
            <Link className="create" to="/register" onClick={remember}>
              Create an account
            </Link>
            <button onClick={() => setChoice(null)}>Back to results</button>
          </>
        ) : (
          <>
            {category ? (
              <button
                onClick={() => {
                  setQuery('')
                  setCategory(null)
                }}
              >
                All categories
              </button>
            ) : (
              <input
                type="search"
                aria-label="Filter services"
                placeholder="Search services or problems"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            )}
            <div className="matches">
              {results.map((entry, i) => (
                <button
                  key={i}
                  onClick={() =>
                    entry.group ? browse(entry.group) : setChoice(entry)
                  }
                >
                  {entry.name}
                  <small>{entry.category}</small>
                  <ChevronRight size={16} />
                </button>
              ))}
              {!results.length && (
                <p>
                  No matches. Try “tap repair” or{' '}
                  <button onClick={() => setQuery('')}>
                    browse all categories
                  </button>
                  .
                </p>
              )}
            </div>
          </>
        )}
      </dialog>
    </main>
  )
}
