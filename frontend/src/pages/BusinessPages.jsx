import { useEffect, useState } from 'react'
import { BadgeAlert, Building2, CalendarDays, ChartNoAxesCombined, CircleHelp, ClipboardList, Compass, ListChecks, Plus, Sparkles } from 'lucide-react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { useConcierge } from '../context/useConcierge'
import { Eyebrow } from '../components/Shared'

const businessCategories = ['Restaurants', 'Cinemas', 'Cafes', 'Adventure', 'Workshops', 'Nightlife', 'Weekend getaways']
import { getMyBusinesses, registerBusiness } from '../api/businesses'
import { approveBookingRule, createBookingRule, getBookingRules } from '../api/bookingRules'
import {
  createExperience,
  getAvailability,
  getBusinessExperiences,
  saveAvailability,
  updateExperience,
} from '../api/experiences'
import { getBusinessBookings } from '../api/bookings'

const navigation = [
  { to: '/partner/onboarding', label: 'Register your business', icon: ListChecks },
  { to: '/partner', end: true, label: 'Overview', icon: ChartNoAxesCombined },
  { to: '/partner/bookings', label: 'Bookings', icon: CalendarDays },
  { to: '/partner/experiences', label: 'Experiences', icon: Compass },
  { to: '/partner/booking-automation', label: 'Booking Automation', icon: Sparkles },
]

const pageDetails = {
  bookings: {
    eyebrow: 'BOOKING MANAGEMENT',
    title: <>Every booking, <i>in one place.</i></>,
    description: 'Review marketplace bookings for your business — date, time, party size, and status.',
    icon: CalendarDays,
    titleNote: 'Marketplace bookings are connected.',
    text: 'These are real marketplace bookings for your selected business, loaded from GET /api/bookings/business/:businessId. Your membership role is verified on every request, and customer identities are not exposed here. Pending bookings are awaiting confirmation; they are not yet confirmed by your team.',
    endpoint: 'GET /api/bookings/business/:businessId · 503 means the marketplace booking SQL is not installed yet.',
  },
  experiences: {
    eyebrow: 'EXPERIENCE MANAGEMENT',
    title: <>Make room for <i>something lovely.</i></>,
    description: 'Manage your experiences, pricing, availability, and capacity.',
    icon: Compass,
    titleNote: 'Experience management is not connected yet.',
    text: 'The backend does not currently provide business-scoped experience list or editing endpoints. No demo experiences are presented as partner inventory.',
    endpoint: 'Required: authorized business experience list, create, update, and availability endpoints.',
  },
  automation: {
    eyebrow: 'BOOKING AUTOMATION',
    title: <>Routine bookings, <i>thoughtfully handled.</i></>,
    description: 'Review and manage the policies that guide eligible booking decisions.',
    icon: Sparkles,
    titleNote: 'Booking rules and automation are fully connected.',
    text: 'Rules are loaded for your selected business. Only business owners see approval controls; the backend independently verifies every request.',
    endpoint: 'Booking rules are synced automatically.',
  },
  onboarding: {
    eyebrow: 'WELCOME, PARTNER',
    title: <>Let’s get your business <i>ready.</i></>,
    description: 'A few thoughtful steps to bring your experiences to Amoré.',
    icon: ListChecks,
    titleNote: 'Business registration is not connected yet.',
    text: 'There is no business registration or membership API in the current backend. This checklist is informational only; details entered here cannot yet be securely submitted or saved.',
    endpoint: 'Required: business registration and owner membership creation endpoints, followed by business profile and experience setup APIs.',
  },
  assistant: {
    eyebrow: 'AI BOOKING ASSISTANT',
    title: <>A little help with <i>booking policies.</i></>,
    description: 'Understand rules, draft policies, and learn from your booking patterns.',
    icon: CircleHelp,
    titleNote: 'The business booking assistant is unavailable.',
    text: 'The existing AI endpoint generates customer date plans; it does not understand business booking rules or historical business data. This page will not send policy or customer information to that unrelated endpoint.',
    endpoint: 'Required: a business-scoped assistant endpoint that suggests policies without approving rules or changing inventory.',
  },
}

function IntegrationNotice({ icon: Icon = BadgeAlert, title, text, endpoint }) {
  return (
    <section className="partner-notice" aria-live="polite">
      <span className="partner-notice-icon"><Icon size={20} /></span>
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
        <small>{endpoint}</small>
      </div>
    </section>
  )
}

function PartnerOverview({ user, business, loading, error }) {
  const { token } = useAuth()
  const [bookingState, setBookingState] = useState({ businessId: null, bookings: [], error: '' })

  useEffect(() => {
    if (!business?.id) return undefined
    let active = true
    getBusinessBookings(token, business.id)
      .then((rows) => { if (active) setBookingState({ businessId: business.id, bookings: rows, error: '' }) })
      .catch((error) => { if (active) setBookingState({ businessId: business.id, bookings: [], error: error.message }) })
    return () => { active = false }
  }, [business?.id, token])

  const bookingsLoading = Boolean(business && bookingState.businessId !== business.id)
  const bookings = bookingsLoading ? [] : bookingState.bookings
  const pendingCount = bookings.filter((item) => item.status === 'pending').length
  const confirmedCount = bookings.filter((item) => item.status === 'confirmed').length
  return (
    <>
      <div className="partner-page-heading">
        <Eyebrow>YOUR BUSINESS, AT A GLANCE</Eyebrow>
        <h1>Welcome to your <i>partner space.</i></h1>
        <p>{user.full_name ? `Hello ${user.full_name}, ` : ''}manage your Amoré business from one thoughtful place.</p>
        {user.business_category && user.app_role !== 'admin' && (
          <span className="partner-category-badge">Category portal: {user.business_category}</span>
        )}
      </div>
      {loading && <p className="partner-loading" role="status">Loading your businesses…</p>}
      {error && <IntegrationNotice title="Your businesses could not be loaded." text={error} endpoint="Please try again after checking your connection and sign-in." />}
      {!loading && !error && !business && (
        <IntegrationNotice
          title="No business is linked to this account yet."
          text="This account does not currently have a business membership. Ask a business owner to add your account, or register a business when onboarding is available."
          endpoint="Business memberships are loaded from your signed-in account."
        />
      )}
      {business && (
        <>
          <section className="partner-business-summary">
            <div className="partner-card-icon"><Building2 size={18} /></div>
            <div className="partner-business-copy">
              <Eyebrow>SELECTED BUSINESS</Eyebrow>
              <h2>{business.name}</h2>
              <p>{[business.category, business.city, business.address].filter(Boolean).join(' · ') || 'Business details not provided'}</p>
            </div>
            <span className="partner-business-meta"><strong>{business.status || 'Status unavailable'}</strong><small>Your role: {business.role || 'Unavailable'}</small></span>
          </section>
          <div className="partner-overview-grid">
            <article className="partner-overview-card">
              <span className="partner-card-icon"><CalendarDays size={18} /></span>
              <Eyebrow>BOOKINGS</Eyebrow>
              <h2>Booking insights</h2>
              <p>
                {bookingsLoading
                  ? 'Loading booking insights…'
                  : bookingState.error
                  ? 'Marketplace booking connection check failed.'
                  : bookings.length === 0
                  ? 'No marketplace bookings yet for this business.'
                  : `${bookings.length} booking${bookings.length === 1 ? '' : 's'} loaded (${confirmedCount} confirmed, ${pendingCount} pending).`}
              </p>
              <span className="partner-data-label">
                {bookingsLoading
                  ? 'Loading…'
                  : bookingState.error
                  ? 'Bookings connection error'
                  : 'Bookings connected'}
              </span>
            </article>
            <article className="partner-overview-card">
              <span className="partner-card-icon"><Building2 size={18} /></span>
              <Eyebrow>YOUR BUSINESS</Eyebrow>
              <h2>{business.name}</h2>
              <p>{business.description || 'Add a description when business profile editing is available.'}</p>
              <span className="partner-data-label">Membership verified</span>
            </article>
            <article className="partner-overview-card">
              <span className="partner-card-icon"><ClipboardList size={18} /></span>
              <Eyebrow>EXPERIENCES</Eyebrow>
              <h2>Experience lineup</h2>
              <p>Experience listings and availability require the business experience service.</p>
              <span className="partner-data-label">Experiences not connected</span>
            </article>
          </div>
          <IntegrationNotice
            icon={ListChecks}
            title="Your onboarding checklist"
            text="Complete your business profile, add experiences, configure availability, then create and review booking rules. Profile editing, experience setup, and booking rules still require additional backend APIs."
            endpoint="This business and your membership role were loaded from your account."
          />
        </>
      )}
    </>
  )
}

function BusinessRegistrationForm({ user, onRegistered }) {
  const { token } = useAuth()
  const { notify } = useConcierge()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [registered, setRegistered] = useState(null)
  // Multi-tenant scoping: a partner account may only onboard a business in the
  // category it chose at signup. Admins may register any category.
  const allowedCategories = user?.app_role === 'admin'
    ? businessCategories
    : (user?.business_category ? [user.business_category] : businessCategories)
  const [fields, setFields] = useState({
    name: '',
    category: allowedCategories[0],
    city: '',
    address: '',
    description: '',
    contact_email: '',
    contact_phone: '',
  })
  const update = (key) => (event) => setFields((current) => ({ ...current, [key]: event.target.value }))

  async function submitBusiness(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const result = await registerBusiness(token, fields)
      setRegistered(result.business)
      setFields({ name: '', category: allowedCategories[0], city: '', address: '', description: '', contact_email: '', contact_phone: '' })
      notify('Business registered! It is pending admin approval.')
      if (onRegistered) onRegistered()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  const categories = allowedCategories

  if (registered) {
    return (
      <section className="partner-onboarding-form-section">
        <div className="partner-rules-heading">
          <div>
            <Eyebrow>SUBMITTED FOR REVIEW</Eyebrow>
            <h2>{registered.name} is registered.</h2>
            <p>Your business was saved with status <strong>{registered.status}</strong>. An Amoré administrator reviews every application; once approved, you can add experiences and availability.</p>
          </div>
        </div>
        <button type="button" className="button button-dark" onClick={() => setRegistered(null)}>Register another business</button>
      </section>
    )
  }

  return (
    <section className="partner-onboarding-form-section">
      <div className="partner-rules-heading">
        <div>
          <Eyebrow>BUSINESS DETAILS</Eyebrow>
          <h2>Register your business</h2>
          {user?.business_category && user?.app_role !== 'admin' && (
            <span className="partner-category-badge">Your portal: {user.business_category}</span>
          )}
          <p>Submitting creates your business and makes you its owner. Applications are reviewed by an Amoré administrator before customers can find you.</p>
        </div>
      </div>
      {error && <p className="account-error" role="alert">{error}</p>}
      <form className="partner-rule-form" onSubmit={submitBusiness}>
        <label className="form-field"><span>Business name</span><input value={fields.name} onChange={update('name')} required maxLength={100} placeholder="The name guests will see" /></label>
        <label className="form-field"><span>Category</span>
          <select value={fields.category} onChange={update('category')}>
            {categories.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="form-field"><span>City</span><input value={fields.city} onChange={update('city')} required maxLength={60} placeholder="Where you operate" /></label>
        <label className="form-field"><span>Address</span><input value={fields.address} onChange={update('address')} maxLength={200} placeholder="Street and area" /></label>
        <label className="form-field"><span>Contact email</span><input type="email" value={fields.contact_email} onChange={update('contact_email')} placeholder="Bookings and questions go here" /></label>
        <label className="form-field"><span>Contact phone</span><input value={fields.contact_phone} onChange={update('contact_phone')} maxLength={20} placeholder="Optional" /></label>
        <label className="form-field form-field-wide"><span>About the business</span><textarea value={fields.description} onChange={update('description')} rows={4} maxLength={600} placeholder="What makes an evening here worth remembering?" /></label>
        <div className="partner-rule-form-actions">
          <small>Your account becomes this business's owner automatically.</small>
          <button type="submit" className="button button-dark" disabled={submitting}>{submitting ? 'Submitting…' : 'Register my business'}</button>
        </div>
      </form>
    </section>
  )
}

function PartnerFeaturePage({ page, business }) {
  const detail = pageDetails[page]
  const Icon = detail.icon
  const { token } = useAuth()
  const [liveRules, setLiveRules] = useState(null)
  const [loadingRules, setLoadingRules] = useState(false)

  useEffect(() => {
    if (page !== 'automation' || !business?.id) {
      setLiveRules(null)
      return
    }
    let active = true
    setLoadingRules(true)
    getBookingRules(token, business.id)
      .then((rules) => {
        if (active) {
          setLiveRules(rules)
          setLoadingRules(false)
        }
      })
      .catch(() => {
        if (active) {
          setLiveRules([])
          setLoadingRules(false)
        }
      })
    return () => { active = false }
  }, [page, business?.id, token])

  const endpointText = page === 'automation' && liveRules !== null
    ? (loadingRules
        ? 'Loading booking rules…'
        : `Booking rules are synced automatically · ${liveRules.length} rule${liveRules.length === 1 ? '' : 's'} loaded (${liveRules.filter(r => r.status === 'active').length} active, ${liveRules.filter(r => r.status === 'draft').length} draft).`)
    : detail.endpoint

  return (
    <>
      <div className="partner-page-heading">
        <Eyebrow>{detail.eyebrow}</Eyebrow>
        <h1>{detail.title}</h1>
        <p>{detail.description}</p>
      </div>
      <IntegrationNotice icon={Icon} title={detail.titleNote} text={detail.text} endpoint={endpointText} />
    </>
  )
}

function PartnerBookingsPage({ business }) {
  const { token } = useAuth()
  const [state, setState] = useState({ businessId: null, bookings: [], error: '' })
  const [reloadToken, setReloadToken] = useState(0)
  const loading = Boolean(business && state.businessId !== business.id)
  const bookings = loading ? [] : state.bookings

  useEffect(() => {
    if (!business?.id) return undefined
    let active = true
    getBusinessBookings(token, business.id)
      .then((rows) => { if (active) setState({ businessId: business.id, bookings: rows, error: '' }) })
      .catch((error) => { if (active) setState({ businessId: business.id, bookings: [], error: error.message }) })
    return () => { active = false }
  }, [business?.id, token, reloadToken])

  if (!business) {
    return <IntegrationNotice
      title="Select a linked business to view its bookings."
      text="Bookings are scoped to a business. Link your account to a business before viewing this section."
      endpoint="Business membership is required by the backend."
    />
  }

  const counts = {
    total: bookings.length,
    pending: bookings.filter((item) => item.status === 'pending').length,
    confirmed: bookings.filter((item) => item.status === 'confirmed').length,
    guests: bookings
      .filter((item) => item.status !== 'cancelled')
      .reduce((sum, item) => sum + (Number(item.guests) || 0), 0),
  }

  return (
    <>
      <div className="partner-page-heading">
        <Eyebrow>BOOKING MANAGEMENT · {business.name}</Eyebrow>
        <h1>Every booking, <i>in one place.</i></h1>
        <p>Marketplace bookings for your business. Pending bookings are waiting for your confirmation — they are not confirmed yet.</p>
      </div>
      {state.error && <IntegrationNotice title="Bookings could not be loaded." text={state.error} endpoint="GET /api/bookings/business/:businessId" />}
      {loading && <p className="partner-loading" role="status">Loading bookings…</p>}
      {!loading && !state.error && (
        <section className="partner-rule-panel">
          <div className="partner-rules-heading">
            <div>
              <Eyebrow>MARKETPLACE BOOKINGS</Eyebrow>
              <h2>{counts.total} booking{counts.total === 1 ? '' : 's'}</h2>
            </div>
            <button type="button" className="button button-dark" onClick={() => setReloadToken((value) => value + 1)}>Refresh</button>
          </div>
          {counts.total > 0 && (
            <div className="partner-rule-counts">
              <span>{counts.pending} <small>Pending</small></span>
              <span>{counts.confirmed} <small>Confirmed</small></span>
              <span>{counts.guests} <small>Guests (active)</small></span>
            </div>
          )}
          {counts.total === 0 ? (
            <p className="partner-rule-empty">No marketplace bookings yet for this business. Bookings appear here as customers reserve your experiences.</p>
          ) : (
            <div className="partner-rule-list">
              {bookings.map((item) => (
                <article className="partner-rule-card" key={item.id}>
                  <div className="partner-rule-card-heading">
                    <div>
                      <h3>{item.booking_date} · {item.time_slot}</h3>
                      <span>{item.status}</span>
                    </div>
                    <small>{item.created_at ? new Date(item.created_at).toLocaleString() : 'Date unavailable'}</small>
                  </div>
                  <div className="partner-rule-details">
                    <span><strong>Guests</strong>{item.guests}</span>
                    <span><strong>Amount</strong>₹{Number(item.amount || 0).toLocaleString('en-IN')}</span>
                    <span><strong>Experience</strong>{item.experience_id ? item.experience_id.slice(0, 8) : '—'}</span>
                  </div>
                  {item.status === 'pending' && <small className="partner-rule-approval">Awaiting confirmation — this booking is not confirmed yet.</small>}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </>
  )
}

function PartnerExperiencesPage({ business }) {
  const { token } = useAuth()
  const { notify } = useConcierge()
  const [state, setState] = useState({ businessId: null, experiences: [], error: '' })
  const [reloadToken, setReloadToken] = useState(0)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [slotsFor, setSlotsFor] = useState(null)
  const loading = Boolean(business && state.businessId !== business.id)
  const experiences = loading ? [] : state.experiences

  useEffect(() => {
    if (!business?.id) return undefined
    let active = true
    getBusinessExperiences(token, business.id)
      .then((rows) => {
        if (active) setState({ businessId: business.id, experiences: rows, error: '' })
      })
      .catch((error) => {
        if (active) setState({ businessId: business.id, experiences: [], error: error.message })
      })
    return () => { active = false }
  }, [business?.id, token, reloadToken])

  if (!business) {
    return <IntegrationNotice
      title="Select a linked business to manage its experiences."
      text="Experience listings are scoped to a business. Link your account to a business before adding listings."
      endpoint="Business membership is required by the backend."
    />
  }

  const canManage = ['owner', 'manager'].includes(business.role)
  const approvedCount = experiences.filter((item) => item.status === 'approved').length

  function reload() { setReloadToken((value) => value + 1) }

  return (
    <>
      <div className="partner-page-heading">
        <Eyebrow>EXPERIENCE MANAGEMENT · {business.name}</Eyebrow>
        <h1>Make room for <i>something lovely.</i></h1>
        <p>Manage your experiences, pricing, availability, and capacity. Listings saved here are reviewed by an Amoré administrator before customers can find them.</p>
      </div>
      {state.error && <p className="account-error" role="alert">{state.error}</p>}
      <section className="partner-rule-panel">
        <div className="partner-rules-heading">
          <div>
            <Eyebrow>YOUR LISTINGS</Eyebrow>
            <h2>Experience lineup</h2>
            <p>{approvedCount} of {experiences.length} listing{experiences.length === 1 ? '' : 's'} live on the customer side.</p>
          </div>
          {canManage && (
            <button type="button" className="button button-dark" onClick={() => { setShowForm((open) => !open); setEditingId(null); setSlotsFor(null) }}>
              <Plus size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />{showForm && !editingId ? 'Close form' : 'New experience'}
            </button>
          )}
        </div>
        {loading && <p className="partner-loading" role="status">Loading experiences…</p>}
        {!loading && !experiences.length && <p className="partner-rule-empty">No experiences yet for this business. Create your first listing to appear on the customer Discover page once approved.</p>}
        {!loading && Boolean(experiences.length) && (
          <div className="partner-rule-list">
            {experiences.map((item) => (
              <article className="partner-rule-card" key={item.id}>
                <div className="partner-rule-card-heading">
                  <div><h3>{item.name}</h3><span>{item.status || 'Status unavailable'}</span></div>
                  <small>{item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Date unavailable'}</small>
                </div>
                {item.description && <p>{item.description}</p>}
                <div className="partner-rule-details">
                  <span><strong>Category</strong>{item.category || '—'}</span>
                  <span><strong>Price</strong>₹{Number(item.price || 0).toLocaleString('en-IN')}</span>
                  <span><strong>Location</strong>{item.location || '—'}</span>
                </div>
                {canManage && (
                  <div className="partner-rule-form-actions">
                    <button type="button" className="button button-dark" onClick={() => { setEditingId(item.id); setShowForm(false); setSlotsFor(null) }}>Edit listing</button>
                    <button type="button" className="button button-dark" onClick={() => { setSlotsFor(item.id); setShowForm(false); setEditingId(null) }}>Availability</button>
                  </div>
                )}
                {canManage && editingId === item.id && (
                  <ExperienceForm
                    business={business}
                    experience={item}
                    token={token}
                    onDone={(message) => { setEditingId(null); notify(message); reload() }}
                    onCancel={() => setEditingId(null)}
                  />
                )}
                {canManage && slotsFor === item.id && (
                  <AvailabilityForm
                    experienceId={item.id}
                    token={token}
                    onDone={(message) => { setSlotsFor(null); notify(message) }}
                    onCancel={() => setSlotsFor(null)}
                  />
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      {canManage && showForm && !editingId && (
        <ExperienceForm
          business={business}
          token={token}
          onDone={(message) => { setShowForm(false); notify(message); reload() }}
          onCancel={() => setShowForm(false)}
        />
      )}
    </>
  )
}

function ExperienceForm({ business, experience, token, onDone, onCancel }) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState(() => ({
    name: experience?.name || '',
    category: experience?.category || 'Special experiences',
    description: experience?.description || '',
    price: experience?.price != null ? String(experience.price) : '',
    location: experience?.location || '',
    image_url: experience?.image_url || '',
  }))
  const update = (key) => (event) => setFields((current) => ({ ...current, [key]: event.target.value }))

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (fields.name.trim().length < 2) {
      setError('Give the experience a name of at least 2 characters.')
      return
    }
    const parsedPrice = Number(fields.price)
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Price must be a non-negative number.')
      return
    }
    setSubmitting(true)
    try {
      const payload = {
        business_id: business.id,
        name: fields.name.trim(),
        category: fields.category.trim(),
        description: fields.description.trim() || undefined,
        price: parsedPrice,
        location: fields.location.trim() || undefined,
        image_url: fields.image_url.trim() || undefined,
      }
      if (experience) {
        delete payload.business_id
        await updateExperience(token, experience.id, payload)
        onDone('Experience updated and returned to admin review.')
      } else {
        await createExperience(token, payload)
        onDone('Experience created and submitted for admin approval.')
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  const categories = ['Special experiences', 'Restaurants', 'Cinemas', 'Cafes', 'Adventure', 'Workshops', 'Nightlife', 'Weekend getaways']

  return (
    <form className="partner-rule-form" onSubmit={submit} style={{ marginTop: 16 }}>
      {error && <p className="account-error" role="alert">{error}</p>}
      <label className="form-field"><span>Experience name</span><input value={fields.name} onChange={update('name')} required maxLength={120} placeholder="Candlelight dinner for two" /></label>
      <label className="form-field"><span>Category</span>
        <select value={fields.category} onChange={update('category')}>
          {categories.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label className="form-field"><span>Price per couple (₹)</span><input type="number" min="0" value={fields.price} onChange={update('price')} required placeholder="e.g. 2500" /></label>
      <label className="form-field"><span>Location</span><input value={fields.location} onChange={update('location')} maxLength={120} placeholder="City or neighbourhood" /></label>
      <label className="form-field"><span>Image URL</span><input value={fields.image_url} onChange={update('image_url')} maxLength={500} placeholder="Optional" /></label>
      <label className="form-field form-field-wide"><span>Description</span><textarea value={fields.description} onChange={update('description')} rows={4} maxLength={800} placeholder="What makes an evening here worth remembering?" /></label>
      <div className="partner-rule-form-actions">
        <small>{experience ? 'Edits return the listing to admin review before customers see it.' : 'New listings are saved as pending for admin approval.'}</small>
        <span><button type="button" className="button" onClick={onCancel}>Cancel</button>{' '}<button type="submit" className="button button-dark" disabled={submitting}>{submitting ? 'Saving…' : experience ? 'Save changes' : 'Create experience'}</button></span>
      </div>
    </form>
  )
}

function AvailabilityForm({ experienceId, token, onDone, onCancel }) {
  const [slots, setSlots] = useState([{ date: '', time: '', total: '', online: '' }])
  const [existing, setExisting] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getAvailability(token, experienceId)
      .then((rows) => { if (active) setExisting(rows) })
      .catch(() => { if (active) setExisting([]) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [experienceId, token])

  const update = (index, key) => (event) => setSlots((current) => current.map((slot, i) => (i === index ? { ...slot, [key]: event.target.value } : slot)))

  async function submit(event) {
    event.preventDefault()
    setError('')
    const cleaned = slots.filter((slot) => slot.date && slot.time.trim() && slot.total)
    if (!cleaned.length) {
      setError('Add at least one complete slot (date, time, and total capacity).')
      return
    }
    setSubmitting(true)
    try {
      await saveAvailability(token, experienceId, cleaned.map((slot) => ({
        date: slot.date,
        time: slot.time.trim(),
        total: Number(slot.total),
        online: Number(slot.online || 0),
      })))
      onDone('Availability slots saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="partner-rule-form" onSubmit={submit} style={{ marginTop: 16 }}>
      {error && <p className="account-error" role="alert">{error}</p>}
      {loading && <p className="partner-loading" role="status">Loading existing slots…</p>}
      {!loading && Boolean(existing.length) && <p className="partner-rule-empty">{existing.length} saved slot{existing.length === 1 ? '' : 's'}: {existing.map((slot) => `${slot.available_date || slot.date} ${slot.time_slot || slot.time}`).join(', ')}</p>}
      {slots.map((slot, index) => (
        <div key={index} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="form-field"><span>Date</span><input type="date" value={slot.date} onChange={update(index, 'date')} required /></label>
          <label className="form-field"><span>Time</span><input value={slot.time} onChange={update(index, 'time')} placeholder="19:00" required /></label>
          <label className="form-field"><span>Total capacity</span><input type="number" min="1" value={slot.total} onChange={update(index, 'total')} required /></label>
          <label className="form-field"><span>Online capacity</span><input type="number" min="0" value={slot.online} onChange={update(index, 'online')} /></label>
          {slots.length > 1 && <button type="button" className="button" onClick={() => setSlots((current) => current.filter((_, i) => i !== index))}>Remove</button>}
        </div>
      ))}
      <div className="partner-rule-form-actions">
        <small>Slots are matched on date and time; saving again updates the same slots.</small>
        <span>
          <button type="button" className="button" onClick={() => setSlots((current) => [...current, { date: '', time: '', total: '', online: '' }])}>Add another slot</button>{' '}
          <button type="button" className="button" onClick={onCancel}>Cancel</button>{' '}
          <button type="submit" className="button button-dark" disabled={submitting}>{submitting ? 'Saving…' : 'Save availability'}</button>
        </span>
      </div>
    </form>
  )
}

function CreateBookingRuleForm({ business, onCreated }) {
  const { token } = useAuth()
  const { notify } = useConcierge()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [fields, setFields] = useState({ rule_name: '', action: 'auto_confirm', description: '', min_party_size: '', max_party_size: '' })
  const update = (key) => (event) => setFields((current) => ({ ...current, [key]: event.target.value }))

  if (!business || !['owner', 'manager'].includes(business.role)) {
    return (
      <IntegrationNotice
        title="Rule creation needs owner or manager access."
        text="Booking rules can only be created by business owners or managers for their own business. Staff accounts can review rules but cannot create them."
        endpoint="Verified by POST /api/booking-rules, which checks your business membership role."
      />
    )
  }

  async function submitRule(event) {
    event.preventDefault()
    setError('')
    if (!fields.rule_name.trim()) {
      setError('Give the rule a short name, for example “Weekday two-top auto confirm”.')
      return
    }
    const conditions = {}
    if (fields.min_party_size) conditions.min_party_size = Number(fields.min_party_size)
    if (fields.max_party_size) conditions.max_party_size = Number(fields.max_party_size)
    setSubmitting(true)
    try {
      await createBookingRule(token, {
        business_id: business.id,
        rule_name: fields.rule_name.trim(),
        description: fields.description.trim() || undefined,
        conditions,
        action: fields.action,
      })
      notify('Booking rule saved as a draft, ready for owner approval.')
      setFields({ rule_name: '', action: 'auto_confirm', description: '', min_party_size: '', max_party_size: '' })
      setShowForm(false)
      onCreated()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="partner-rule-create">
      <div className="partner-rules-heading">
        <div>
          <Eyebrow>NEW BOOKING RULE · {business.name}</Eyebrow>
          <h2>Create a rule</h2>
          <p>Rules are saved as drafts. Only the business owner can approve them into active policies, and the backend verifies that permission on every request.</p>
        </div>
        <button type="button" className="button button-dark" onClick={() => setShowForm((open) => !open)}>
          {showForm ? 'Close form' : 'Draft a new rule'}
        </button>
      </div>
      {error && <p className="account-error" role="alert">{error}</p>}
      {showForm && (
        <form className="partner-rule-form" onSubmit={submitRule}>
          <label className="form-field"><span>Rule name</span><input value={fields.rule_name} onChange={update('rule_name')} required maxLength={80} placeholder="Weekday two-top auto confirm" /></label>
          <label className="form-field"><span>When the conditions match, Amoré should</span>
            <select value={fields.action} onChange={update('action')}>
              <option value="auto_confirm">Auto confirm the booking</option>
              <option value="manual_review">Hold it for manual review</option>
            </select>
          </label>
          <label className="form-field"><span>Conditions — smallest party</span><input type="number" min="1" value={fields.min_party_size} onChange={update('min_party_size')} placeholder="Optional, e.g. 2" /></label>
          <label className="form-field"><span>Conditions — largest party</span><input type="number" min="1" value={fields.max_party_size} onChange={update('max_party_size')} placeholder="Optional, e.g. 4" /></label>
          <label className="form-field form-field-wide"><span>Notes for your team</span><textarea value={fields.description} onChange={update('description')} rows={3} maxLength={400} placeholder="Why this rule exists, and anything your staff should know." /></label>
          <div className="partner-rule-form-actions">
            <small>Conditions are stored as JSON on the rule. Fields left blank are simply not applied.</small>
            <button type="submit" className="button button-dark" disabled={submitting}>{submitting ? 'Saving…' : 'Save draft rule'}</button>
          </div>
        </form>
      )}
    </section>
  )
}

function BookingRulesPanel({ business, rulesReloadToken }) {
  const { token } = useAuth()
  const [ruleState, setRuleState] = useState({ businessId: null, rules: [], error: '' })
  const [approvalError, setApprovalError] = useState('')
  const [approvingId, setApprovingId] = useState('')
  const loading = Boolean(business && ruleState.businessId !== business.id)
  const rules = loading ? [] : ruleState.rules
  const loadError = loading ? '' : ruleState.error

  useEffect(() => {
    if (!business?.id) return undefined

    let active = true
    getBookingRules(token, business.id)
      .then((result) => {
        if (active) setRuleState({ businessId: business.id, rules: result, error: '' })
      })
      .catch((error) => {
        if (active) setRuleState({ businessId: business.id, rules: [], error: error.message })
      })

    return () => {
      active = false
    }
  }, [business?.id, token, rulesReloadToken])

  async function handleApprove(ruleId) {
    setApprovingId(ruleId)
    setApprovalError('')
    try {
      await approveBookingRule(token, ruleId)
      const refreshedRules = await getBookingRules(token, business.id)
      setRuleState({ businessId: business.id, rules: refreshedRules, error: '' })
    } catch (error) {
      setApprovalError(error.message)
    } finally {
      setApprovingId('')
    }
  }

  if (!business) {
    return <IntegrationNotice
      title="Select a linked business to view its rules."
      text="Booking rules are scoped to a business. Link your account to a business before viewing this section."
      endpoint="Business membership is required by the backend."
    />
  }

  const counts = {
    total: rules.length,
    draft: rules.filter((rule) => rule.status === 'draft').length,
    active: rules.filter((rule) => rule.status === 'active').length,
    disabled: rules.filter((rule) => rule.status === 'disabled').length,
  }

  return (
    <>
      <section className="partner-rule-panel">
      <div className="partner-rules-heading">
        <div>
          <Eyebrow>RULES OVERVIEW · {business.name}</Eyebrow>
          <h2>Booking rules</h2>
        </div>
        <span className="partner-data-label">{loading ? 'Loading…' : `${counts.total} total`}</span>
      </div>
      {!loading && loadError && <p className="account-error" role="alert">{loadError}</p>}
      {approvalError && <p className="account-error" role="alert">{approvalError}</p>}
      {!loading && !loadError && (
        <>
          <div className="partner-rule-counts">
            <span>{counts.draft} <small>Draft</small></span>
            <span>{counts.active} <small>Active</small></span>
            <span>{counts.disabled} <small>Disabled</small></span>
            <span>{counts.draft} <small>Awaiting owner approval</small></span>
          </div>
          {rules.length === 0 ? (
            <p className="partner-rule-empty">No booking rules have been created for this business.</p>
          ) : (
            <div className="partner-rule-list">
              {rules.map((rule) => (
                <article className="partner-rule-card" key={rule.id}>
                  <div className="partner-rule-card-heading">
                    <div><h3>{rule.rule_name}</h3><span>{rule.status || 'Status unavailable'}</span></div>
                    <small>{rule.created_at ? new Date(rule.created_at).toLocaleDateString() : 'Date unavailable'}</small>
                  </div>
                  {rule.description && <p>{rule.description}</p>}
                  <div className="partner-rule-details">
                    <span><strong>Action</strong>{rule.action === 'auto_confirm' ? 'Auto confirm' : rule.action === 'manual_review' ? 'Manual review' : rule.action || 'Unavailable'}</span>
                    <span><strong>Conditions</strong><code>{JSON.stringify(rule.conditions || {})}</code></span>
                  </div>
                  {rule.approved_at && <small className="partner-rule-approval">Approved {new Date(rule.approved_at).toLocaleString()}{rule.approved_by ? ` · by ${rule.approved_by}` : ''}</small>}
                  {business.role === 'owner' && rule.status === 'draft' && (
                    <button className="button button-dark partner-approve-button" type="button" disabled={Boolean(approvingId)} onClick={() => handleApprove(rule.id)}>
                      {approvingId === rule.id ? 'Approving…' : 'Approve rule'}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {loading && <p className="partner-loading" role="status">Loading booking rules…</p>}
    </section>
    </>
  )
}

export function BusinessPartnerPage() {
  const { user, token } = useAuth()
  const location = useLocation()
  const [businessState, setBusinessState] = useState({ token: null, businesses: [], error: '' })
  const [selectedBusinessId, setSelectedBusinessId] = useState('')
  const businessLoading = businessState.token !== token
  const businesses = businessLoading ? [] : businessState.businesses
  const businessError = businessLoading ? '' : businessState.error
  const [rulesReloadToken, setRulesReloadToken] = useState(0)
  const [businessesRefresh, setBusinessesRefresh] = useState(0)

  function reloadBusinesses() {
    setBusinessesRefresh((value) => value + 1)
  }

  useEffect(() => {
    let active = true

    getMyBusinesses(token)
      .then((result) => {
        if (!active) return
        setBusinessState({ token, businesses: result, error: '' })
        setSelectedBusinessId((currentId) => (
          result.some((business) => business.id === currentId)
            ? currentId
            : result[0]?.id || ''
        ))
      })
      .catch((error) => {
        if (!active) return
        setBusinessState({ token, businesses: [], error: error.message })
        setSelectedBusinessId('')
      })

    return () => {
      active = false
    }
  }, [token, businessesRefresh])

  if (!user) return <Navigate to="/login" replace state={{ from: location, notice: 'Please log in to view the partner workspace.' }} />

  // RBAC: the partner portal is for partner (and admin) accounts only. A
  // customer account is redirected to its own portal.
  if (user.app_role === 'customer') {
    return <Navigate to="/dashboard" replace state={{ from: location, notice: 'The partner workspace is for business partner accounts. Your customer portal is here.' }} />
  }

  const selectedBusiness = businesses.find((business) => business.id === selectedBusinessId) || null

  function reloadRules() { setRulesReloadToken((value) => value + 1) }

  return (
    <div className="page-shell partner-shell">
      <div className="container partner-layout">
        <aside className="partner-sidebar" aria-label="Business partner navigation">
          <div className="partner-brand">
            <span className="partner-brand-icon"><Building2 size={17} /></span>
            <div><strong>Partner space</strong><small>AMORÉ BUSINESS</small></div>
          </div>
          <nav className="partner-nav">
            <span className="partner-nav-label">WORKSPACE</span>
            {navigation.map(({ to, end, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `partner-nav-link${isActive ? ' active' : ''}`}>
                <Icon size={17} /><span>{label}</span>
              </NavLink>
            ))}
            <NavLink to="/partner/assistant" className={({ isActive }) => `partner-nav-link${isActive ? ' active' : ''}`}>
              <CircleHelp size={17} /><span>AI assistant</span>
            </NavLink>
          </nav>
          <div className="partner-profile">
            <span className="partner-profile-avatar">{(user.full_name || user.email || 'A').slice(0, 1).toUpperCase()}</span>
            <div><strong>{user.full_name || 'Signed-in account'}</strong><small>{selectedBusiness?.role || 'No business role'}</small></div>
          </div>
        </aside>
        <main className="partner-main" key={location.pathname}>
          <div className="partner-topbar">
            <span><span className="partner-status-dot" /> Partner services{user.business_category ? ` · ${user.business_category}` : ''}</span>
            {businesses.length > 1 ? (
              <label className="partner-business-picker">
                <span>Business</span>
                <select value={selectedBusinessId} onChange={(event) => setSelectedBusinessId(event.target.value)} aria-label="Select business">
                  {businesses.map((business) => <option key={business.id} value={business.id}>{business.name} · {business.role}</option>)}
                </select>
              </label>
            ) : <span>{businessLoading ? 'Loading business…' : selectedBusiness ? `${selectedBusiness.name} · ${selectedBusiness.role}` : 'No linked business'}</span>}
          </div>
          <Routes>
            <Route index element={<PartnerOverview user={user} business={selectedBusiness} loading={businessLoading} error={businessError} />} />
            <Route path="bookings" element={<PartnerBookingsPage business={selectedBusiness} />} />
            <Route path="experiences" element={<PartnerExperiencesPage business={selectedBusiness} />} />
            <Route path="booking-automation" element={(
              <>
                <PartnerFeaturePage page="automation" business={selectedBusiness} />
                <CreateBookingRuleForm business={selectedBusiness} onCreated={reloadRules} />
                <BookingRulesPanel business={selectedBusiness} rulesReloadToken={rulesReloadToken} />
              </>
            )} />
            <Route path="onboarding" element={(
              <>
                <PartnerFeaturePage page="onboarding" business={selectedBusiness} />
                <BusinessRegistrationForm user={user} onRegistered={reloadBusinesses} />
              </>
            )} />
            <Route path="assistant" element={<PartnerFeaturePage page="assistant" business={selectedBusiness} />} />
            <Route path="*" element={<Navigate to="/partner" replace />} />
          </Routes>
          <div className="partner-footer-note">Your sign-in is verified. Business permissions and data are not inferred from customer account details.</div>
        </main>
      </div>
    </div>
  )
}
