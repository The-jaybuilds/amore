import { useState, useEffect } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronRight, Heart, LockKeyhole, Mail, Sparkles, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useConcierge } from '../context/useConcierge'
import { useAuth } from '../context/useAuth'
import { experiences } from '../data/experiences'
import { DemoNote, EmptyState, ExperienceCard, Eyebrow } from '../components/Shared'
import {
  completePasswordReset,
  handleGoogleRedirect,
  loginAccount,
  registerAccount,
  requestPasswordReset,
  signInWithGoogle,
  updateCurrentUser,
} from '../api/auth'

const businessCategories = ['Restaurants', 'Cinemas', 'Cafes', 'Adventure', 'Workshops', 'Nightlife', 'Weekend getaways']

const modes = {
  login: { eyebrow: 'WELCOME BACK', title: <>Come on <i>in.</i></>, text: 'Your next lovely little plan is right where you left it.' },
  signup: { eyebrow: 'A LITTLE MORE MAGIC', title: <>Let’s make room for <i>lovely.</i></>, text: 'Choose your account type. Customers plan dates; partners run a business on Amoré.' },
  forgot: { eyebrow: 'IT HAPPENS TO THE BEST OF US', title: <>Let’s get you <i>back in.</i></>, text: 'Leave the email address you signed up with and we’ll take it from here.' },
  reset: { eyebrow: 'ONE LAST LITTLE STEP', title: <>Choose a new <i>password.</i></>, text: 'Make it one only you know. Your reset link can only be used once.' },
  profile: { eyebrow: 'A LITTLE ABOUT YOU', title: <>Your kind of <i>lovely.</i></>, text: 'A few details help us find experiences that feel like you.' },
}

export function AccountPage({ mode }) {
  const content = modes[mode]
  const [signupRole, setSignupRole] = useState('customer')
  const [done, setDone] = useState(false)

  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { notify } = useConcierge()
  const { signIn, user, token, updateUser } = useAuth()
  const isRecovery = mode === 'forgot'
  const isReset = mode === 'reset'
  const isProfile = mode === 'profile'
  const isSignup = mode === 'signup'
  const isLogin = mode === 'login'
  const resetToken = new URLSearchParams(location.search).get('token')

  // After Google redirects back to /login, exchange the Supabase session
  // for our own app JWT. Only runs on the login page, once.
  useEffect(() => {
    if (mode !== 'login') return
    let cancelled = false
    handleGoogleRedirect()
      .then((result) => {
        if (cancelled || !result?.token) return
        signIn(result.token, result.user, false)
        notify('You’re logged in with Google')
        navigate(result.user?.app_role === 'partner' ? '/partner' : '/dashboard', { replace: true })
      })
      .catch((error) => {
        if (!cancelled) setErrorMessage(error.message)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  async function submit(event) {
    event.preventDefault()
    setErrorMessage('')

    if (isLogin || isSignup) {
      const formData = new FormData(event.currentTarget)
      setIsSubmitting(true)
      try {
        const credentials = {
          email: formData.get('email'),
          password: formData.get('password'),
        }

        if (isSignup) {
          const role = formData.get('role') === 'partner' ? 'partner' : 'customer'
          await registerAccount({
            ...credentials,
            full_name: formData.get('full_name'),
            city: formData.get('city'),
            role,
            ...(role === 'partner' ? { business_category: formData.get('business_category') } : {}),
          })
          navigate('/login', {
            replace: true,
            state: {
              notice: role === 'partner'
                ? 'Your partner account was created. Log in to register your business.'
                : 'Your account was created. Log in to continue.',
            },
          })
          return
        }

        const result = await loginAccount(credentials)
        if (!result.token) {
          throw new Error('The login response did not include an authentication token.')
        }
        signIn(result.token, result.user, formData.get('remember') === 'on')
        notify('You’re logged in')
        // RBAC: send each role to its own portal. A partner lands in the
        // partner workspace; customers (and admins via /dashboard) elsewhere.
        const destination = result.user?.app_role === 'partner' ? '/partner' : (location.state?.from?.pathname || '/dashboard')
        navigate(destination, { replace: true })
      } catch (error) {
        setErrorMessage(error.message)
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (isRecovery) {
      const formData = new FormData(event.currentTarget)
      setIsSubmitting(true)
      try {
        await requestPasswordReset(formData.get('email'))
        setDone(true)
      } catch (error) {
        setErrorMessage(error.message)
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (isReset) {
      const formData = new FormData(event.currentTarget)
      const password = formData.get('password')
      if (password !== formData.get('confirm_password')) {
        setErrorMessage('The passwords do not match.')
        return
      }

      setIsSubmitting(true)
      try {
        await completePasswordReset(resetToken, password)
        navigate('/login', {
          replace: true,
          state: { notice: 'Your password was reset. Log in with your new password.' },
        })
      } catch (error) {
        setErrorMessage(error.message)
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    if (isProfile) {
      const formData = new FormData(event.currentTarget)
      setIsSubmitting(true)
      try {
        const result = await updateCurrentUser(token, {
          full_name: formData.get('full_name'),
          city: formData.get('city'),
        })
        updateUser(result.user)
        notify('Your profile was updated')
        navigate('/dashboard')
      } catch (error) {
        setErrorMessage(error.message)
      } finally {
        setIsSubmitting(false)
      }
      return
    }

  }

  return <div className="account-page"><div className="account-aside"><div className="account-aside-image" /><div className="account-aside-content"><Link className="brand brand-light" to="/"><span className="brand-mark brand-mark-logo"><img src="/love-heart-logo.jpg" alt="" /></span><span className="brand-copy"><strong>lovelogic</strong><small>BY RICOZ INNOVATION</small></span></Link><span className="eyebrow eyebrow-light">SOMETHING GOOD IS AHEAD</span><h2>There’s a little more <i>lovely</i> in your day.</h2><p>Whenever you're ready, we'll help you find it.</p><span className="account-aside-signoff">Meet. Connect. Experience. <Heart size={14} /></span></div></div><div className="account-main"><form className="account-form" onSubmit={submit}><Eyebrow>{content.eyebrow}</Eyebrow><h1>{content.title}</h1><p className="account-intro">{content.text}</p>
    {!isRecovery && !isReset && !isProfile && <button type="button" className="google-button" disabled={isSubmitting} onClick={() => { setErrorMessage(''); signInWithGoogle().catch((error) => setErrorMessage(error.message)) }}><span className="google-multicolor-g"><svg viewBox="0 0 24 24" width="16" height="16"><path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.13 0-5.78-2.11-6.73-4.96H1.18v3.14C3.15 21.35 7.22 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.62H1.18C.43 8.14 0 9.87 0 12s.43 3.86 1.18 5.38l4.09-3.14z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.15 2.65 1.18 6.62l4.09 3.14c.95-2.85 3.6-4.96 6.73-4.96z"/></svg></span>Sign in with Google</button>}
    {(isLogin || isSignup) && location.state?.notice && <p className="account-notice" role="status">{location.state.notice}</p>}
    {errorMessage && <p className="account-error" role="alert">{errorMessage}</p>}
    {!isRecovery && !isReset && !isProfile && <div className="form-divider"><span>OR TAKE THE QUIET WAY</span></div>}
    {isReset && !resetToken ? <div className="account-error" role="alert">This reset link is missing its token or is invalid. <Link to="/forgot-password">Request a new link</Link>.</div> : done && isRecovery ? <div className="recovery-success"><span><Check size={18} /></span><strong>Keep an eye on your inbox.</strong><p>If an account exists for that email, a reset link has been sent. It expires in 15 minutes and can only be used once.</p></div> : <div className="account-fields">
      {isSignup && (
        <div className="form-field signup-role-picker" role="radiogroup" aria-label="Account type">
          <span>Choose your account type</span>
          <div className="signup-role-options">
            <label className={signupRole === 'customer' ? 'signup-role active' : 'signup-role'}>
              <input type="radio" name="role" value="customer" checked={signupRole === 'customer'} onChange={() => setSignupRole('customer')} />
              <strong>Customer</strong><small>I plan dates and book experiences</small>
            </label>
            <label className={signupRole === 'partner' ? 'signup-role active' : 'signup-role'}>
              <input type="radio" name="role" value="partner" checked={signupRole === 'partner'} onChange={() => setSignupRole('partner')} />
              <strong>Business partner</strong><small>I run a business and host experiences</small>
            </label>
          </div>
        </div>
      )}
      {isSignup && signupRole === 'partner' && (
        <label className="form-field"><span>Your business type</span>
          <select name="business_category" defaultValue="Restaurants" required aria-label="Business category">
            {businessCategories.map((category) => <option key={category}>{category}</option>)}
          </select>
          <small className="account-hint">Your partner portal is scoped to this category — a restaurant owner sees a restaurant portal, a cinema owner a cinema portal.</small>
        </label>
      )}
      {(isSignup || isProfile) && <label className="form-field"><span><UserRound size={15} /> Your name</span><input name="full_name" autoComplete="name" defaultValue={isProfile ? user?.full_name : undefined} required placeholder="What should we call you?" /></label>}
      {(isSignup || isProfile) && <label className="form-field"><span>Your city</span><input name="city" autoComplete="address-level2" defaultValue={isProfile ? user?.city || '' : undefined} required placeholder="Where are you based?" /></label>}
      {!isReset && (isProfile ? <label className="form-field"><span><Mail size={15} /> Account email</span><input type="email" value={user?.email || ''} readOnly /></label> : <label className="form-field"><span><Mail size={15} /> Your email</span><input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>)}
      {!isRecovery && !isProfile && <label className="form-field"><span><LockKeyhole size={15} /> {isReset ? 'New password' : 'Your password'}</span><input name="password" type="password" autoComplete={isSignup || isReset ? 'new-password' : 'current-password'} required minLength={isSignup || isReset ? 8 : undefined} placeholder={isSignup || isReset ? 'At least 8 characters' : 'Your password'} /></label>}
      {isReset && <label className="form-field"><span><LockKeyhole size={15} /> Confirm your new password</span><input name="confirm_password" type="password" autoComplete="new-password" required minLength={8} placeholder="Enter the new password again" /></label>}
      {isLogin && <div className="account-forgot"><label><input name="remember" type="checkbox" /> Keep me signed in</label><Link to="/forgot-password">Forgot password?</Link></div>}
      <button className="button button-dark button-large account-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : isRecovery ? 'Send me a reset link' : isReset ? 'Save my new password' : isProfile ? 'Finish my profile' : isSignup ? 'Create my account' : 'Log in'} <ArrowRight size={15} /></button>
    </div>}
    <p className="account-switch">{isLogin ? <>New around here? <Link to="/signup">Create an account <ChevronRight size={14} /></Link></> : isSignup ? <>Already one of us? <Link to="/login">Log in <ChevronRight size={14} /></Link></> : isRecovery || isReset ? <Link to="/login">Back to log in <ChevronRight size={14} /></Link> : <Link to="/dashboard">Skip for now <ChevronRight size={14} /></Link>}</p>
    {(isLogin || isSignup) ? <DemoNote>Your password is sent to the configured backend and is not saved in this browser.</DemoNote> : isProfile ? <DemoNote>Your name and city are saved to your account.</DemoNote> : isRecovery || isReset ? <DemoNote>Reset links expire after 15 minutes and can only be used once.</DemoNote> : <DemoNote>Google sign-in is a demo-only feature.</DemoNote>}
  </form></div></div>
}

export function DashboardPage() {
  const { wishlist, itinerary, favoritesLoading, favoritesError } = useConcierge()
  const { user, signOut } = useAuth()
  const saved = experiences.filter((item) => wishlist.includes(item.id))
  const [tab, setTab] = useState('Saved experiences')
  return <div className="page-shell dashboard-page"><div className="container"><div className="dashboard-welcome"><div><Eyebrow>A LITTLE PLACE, ALL YOURS</Eyebrow><h1>Welcome back, <i>{user.full_name}</i></h1><p>Good to see you. Let's find the next lovely little thing.</p></div><Link to="/planner" className="button button-dark">Plan a date <ArrowUpRight size={15} /></Link></div><div className="dashboard-card-grid"><Link to="/planner" className="dashboard-stat"><span className="stat-icon"><Sparkles size={17} /></span><span><strong>{itinerary ? '1' : '0'}</strong><small>Plans in the works</small></span><ArrowUpRight size={16} /></Link><button className="dashboard-stat" onClick={() => setTab('Saved experiences')}><span className="stat-icon"><Heart size={17} /></span><span><strong>{favoritesLoading ? '…' : saved.length}</strong><small>Places you've saved</small></span><ArrowUpRight size={16} /></button><Link to="/signup" className="dashboard-stat"><span className="stat-icon"><Check size={17} /></span><span><strong>Amoré Free</strong><small>Your current plan</small></span><ArrowUpRight size={16} /></Link></div><div className="dashboard-content">{favoritesError && <p className="account-error" role="alert">{favoritesError}</p>}<div className="dashboard-content-head"><div><Eyebrow>YOUR LITTLE COLLECTION</Eyebrow><h2>{itinerary && tab === 'My itinerary' ? 'Your next good memory.' : 'The things you’ve fallen for.'}</h2></div><div className="dashboard-tabs"><button className={tab === 'Saved experiences' ? 'active' : ''} onClick={() => setTab('Saved experiences')}>Saved ({favoritesLoading ? '…' : saved.length})</button><button className={tab === 'My itinerary' ? 'active' : ''} onClick={() => setTab('My itinerary')}>My itinerary</button></div></div>{tab === 'My itinerary' ? itinerary ? <div className="dashboard-itinerary"><span className="stat-icon"><Sparkles size={17} /></span><div><span className="eyebrow">YOUR UPCOMING DATE · DEMO</span><h3>{itinerary.title}</h3><p>{itinerary.date} · {itinerary.city} · ₹{itinerary.budget?.toLocaleString('en-IN')} estimated</p></div><Link to="/itinerary" className="button button-outline">Open itinerary <ArrowRight size={14} /></Link></div> : <EmptyState title="Nothing on the calendar just yet." text="Pick a feeling, and we'll help with the rest." to="/planner" action="Plan something lovely" /> : favoritesLoading ? <p>Loading saved experiences…</p> : saved.length ? <div className="experience-grid">{saved.map((item) => <ExperienceCard item={item} key={item.id} />)}</div> : <EmptyState title="Your little collection starts with a heart." text="Save places that catch your eye and find them here whenever you're ready." to="/discover" action="Find somewhere lovely" />}</div><div className="dashboard-account"><span className="account-avatar"><UserRound size={19} /></span><div><strong>{user.full_name}</strong><span>{user.email}</span></div><button className="text-link" onClick={signOut}>Log out <ArrowUpRight size={14} /></button></div><DemoNote>This dashboard uses your authenticated account. Plans, saved places, and bookings are still demo-only.</DemoNote></div></div>
}
