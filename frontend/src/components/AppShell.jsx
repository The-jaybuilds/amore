import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { ArrowUpRight, Building2, Camera, Film, Heart, Menu, MessageCircle, X } from 'lucide-react'
import { useConcierge } from '../context/useConcierge'
import { useAuth } from '../context/useAuth'

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/discover', label: 'Discover' },
  { to: '/planner', label: 'AI Date Planner' },
  { to: '/movies', label: 'Movies' },
  { to: '/itinerary', label: 'My Itinerary' },
]

const partnerLinks = [
  { to: '/partner', label: 'Overview', end: true },
  { to: '/partner/bookings', label: 'Bookings' },
  { to: '/partner/experiences', label: 'Experiences' },
  { to: '/partner/booking-automation', label: 'Booking Automation' },
  { to: '/partner/onboarding', label: 'Business onboarding' },
]

function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { toast, notify } = useConcierge()
  const { user } = useAuth()
  const location = useLocation()
  const isAdminRoute = location.pathname === '/admin' || location.pathname.startsWith('/admin/')
  const isPartnerRoute = location.pathname === '/partner' || location.pathname.startsWith('/partner/')

  if (isAdminRoute) {
    return (
      <>
        <main key={location.pathname}><Outlet /></main>
        {toast && <div className="toast" role="status"><span>♥</span>{toast}</div>}
      </>
    )
  }

  return (
    <>
      {isPartnerRoute ? (
        <header className="site-header partner-header">
          <div className="nav-wrap">
            <Link className="brand" to="/partner" aria-label="LoveLogic partner space">
              <span className="brand-mark"><Building2 size={15} /></span>
              <span className="brand-copy"><strong>Partner space</strong><small>LOVELOGIC BUSINESS</small></span>
            </Link>
            <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Partner navigation">
              {partnerLinks.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)}>
                  {link.label}
                </NavLink>
              ))}
              <Link className="nav-mobile-account" to="/dashboard" onClick={() => setMenuOpen(false)}>
                {user ? 'My profile' : 'Log in'}
              </Link>
            </nav>
            <div className="nav-actions">
              <Link className="nav-login" to="/">Customer site</Link>
              <Link className="button button-dark nav-signup" to="/dashboard">My profile <ArrowUpRight size={15} /></Link>
            </div>
            <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </header>
      ) : (
        <>
          <div className="announcement">
            <span>A little more magic, a lot less planning.</span>
            <Link to="/planner">Meet your AI date concierge <ArrowUpRight size={13} /></Link>
          </div>
          <header className="site-header">
            <div className="nav-wrap">
              <Link className="brand" to="/" aria-label="LoveLogic by Ricoz Innovation home">
                <span className="brand-mark"><Heart size={16} fill="currentColor" /></span>
                <span className="brand-copy"><strong>lovelogic</strong><small>BY RICOZ INNOVATION</small></span>
              </Link>
              <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main navigation">
                {links.map((link) => (
                  <NavLink key={link.to} to={link.to} end={link.end} onClick={() => setMenuOpen(false)}>
                    {link.label}
                  </NavLink>
                ))}
                <Link className="nav-mobile-account" to={user ? '/dashboard' : '/login'} onClick={() => setMenuOpen(false)}>
                  {user ? 'My profile' : 'Log in'}
                </Link>
              </nav>
              <div className="nav-actions">
                {user?.app_role === 'admin' && <Link className="nav-login" to="/admin">Admin</Link>}
                <Link className="nav-login" to={user ? '/dashboard' : '/login'}>
                  {user ? 'My profile' : 'Log in'}
                </Link>
                <Link className="button button-dark nav-signup" to="/signup">Get started <ArrowUpRight size={15} /></Link>
              </div>
              <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
                {menuOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
            </div>
          </header>
        </>
      )}
      <main key={location.pathname}><Outlet /></main>
      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <Link className="brand brand-light" to="/">
              <span className="brand-mark"><Heart size={15} fill="currentColor" /></span>
              <span className="brand-copy"><strong>lovelogic</strong><small>BY RICOZ INNOVATION</small></span>
            </Link>
            <p>Less planning. More butterflies.<br />Meet. Connect. Experience.</p>
            <div className="footer-socials" aria-label="Social channels">
              <span className="footer-note">Find us here soon</span>
              <button aria-label="Instagram coming soon" title="Instagram coming soon" onClick={() => notify('LoveLogic on Instagram — coming soon')}><Camera size={15} /></button>
              <button aria-label="Community coming soon" title="Community coming soon" onClick={() => notify('LoveLogic community — coming soon')}><MessageCircle size={15} /></button>
              <button aria-label="Video stories coming soon" title="Video stories coming soon" onClick={() => notify('LoveLogic video stories — coming soon')}><Film size={15} /></button>
            </div>
            <span className="footer-note">Thoughtfully imagined by Ricoz Innovation.</span>
          </div>
          <div className="footer-column"><strong>Explore</strong><Link to="/discover">All experiences</Link><Link to="/restaurants">Restaurants</Link><Link to="/movies">Movies</Link><Link to="/planner">AI date planner</Link></div>
          <div className="footer-column"><strong>Your LoveLogic</strong><Link to="/itinerary">My itinerary</Link><Link to="/dashboard">My account</Link><Link to="/partner">Business partner space</Link><Link to="/signup">Create an account</Link><Link to="/login">Log in</Link></div>
          <div className="footer-letter"><span className="eyebrow eyebrow-light">A NOTE FROM US</span><h3>Good dates start<br />with a little <i>intention.</i></h3><Link to="/planner">Plan something lovely <ArrowUpRight size={15} /></Link></div>
        </div>
        <div className="footer-bottom"><span>© 2026 LoveLogic by Ricoz Innovation</span><span>Demo experiences are for inspiration only; bookings are simulated.</span><Link to="/signup">Privacy & terms</Link></div>
      </footer>
      {toast && <div className="toast" role="status"><span>♥</span>{toast}</div>}
    </>
  )
}

export default AppShell
