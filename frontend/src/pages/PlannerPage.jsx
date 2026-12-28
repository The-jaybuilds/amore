import { useState } from 'react'
import { ArrowRight, CalendarDays, Check, Clock3, MapPin, Sparkles, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { generateDatePlan } from '../api/ai'
import { useConcierge } from '../context/useConcierge'
import { useAuth } from '../context/useAuth'
import { DemoNote, Eyebrow } from '../components/Shared'

const minimumDate = new Date().toISOString().slice(0, 10)

function createDemoPlan(form) {
  const occasion = {
    'Just because': 'just-because date',
    'A first date': 'first date',
    'An anniversary': 'anniversary',
    'A birthday': 'birthday',
    'A little surprise': 'surprise date',
  }[form.occasion]
  const city = form.city || 'Mumbai'
  return {
    title: `A ${form.atmosphere.toLowerCase()} ${occasion} in ${city}`,
    city,
    date: form.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    time: form.time,
    budget: Number(form.budget),
    people: Number(form.people),
    occasion: form.occasion,
    mood: form.mood,
    items: [
      { title: 'A table at Sorella', type: 'Dinner for two', description: 'A candlelit Italian table to start the evening.', time: form.time || '18:30', cost: 1800, image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80' },
      { title: 'A little walk, just because', type: 'A golden-hour pause', description: 'Take the long way. The light is lovely this time of day.', time: '20:15', cost: 0, image: 'https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=600&q=80' },
      { title: 'One more for the road', type: 'Something sweet', description: 'Something sweet and a slower end to a good evening.', time: '21:00', cost: 650, image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=600&q=80' },
    ],
  }
}

const planOptions = [
  { name: 'LoveLogic Free', price: '₹0', description: 'A thoughtfully guided sample plan' },
  { name: 'LoveLogic Plus', price: '₹299', description: 'Smart suggestions and saved favorites' },
  { name: 'Full-Service Concierge', price: '₹999', description: 'Round-the-clock planning for your next big date' },
]

function PlannerPage() {
  const { setItinerary, notify, preferences, setPreferences, subscription, setSubscription } = useConcierge()
  const { token, loading: authLoading } = useAuth()
  const [form, setForm] = useState(preferences)
  const [loading, setLoading] = useState(false)
  const [generatedPlan, setGeneratedPlan] = useState(null)
  const [error, setError] = useState('')
  const [selectedPlan, setSelectedPlan] = useState(subscription || 'Amoré Plus')
  const update = (key) => (event) => {
    const next = { ...form, [key]: event.target.value }
    setForm(next)
    setPreferences(next)
  }

  async function generatePlan(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      let plan
      if (token) {
        const result = await generateDatePlan(token, {
          city: form.city.trim() || 'Mumbai',
          date: form.date,
          time: form.time,
          people: Number(form.people),
          budget: Number(form.budget),
          occasion: form.occasion,
          mood: form.mood,
          atmosphere: form.atmosphere,
          food: form.food.trim(),
        })
        plan = result.plan
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 450))
        plan = createDemoPlan(form)
      }

      setItinerary(plan)
      setGeneratedPlan(plan)
      notify(token ? 'Your AI-powered date plan is ready' : 'Your sample date plan is ready')
      window.setTimeout(() => document.getElementById('generated-plan')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const handlePlanSelect = (planName) => {
    setSelectedPlan(planName)
    setSubscription(planName)
    notify(`${planName} is now active for your date planning.`)
  }

  return (
    <div className="page-shell planner-page"><div className="container planner-container"><div className="planner-heading"><Eyebrow>A LITTLE HELP FROM YOUR AI CONCIERGE</Eyebrow><h1>Tell us the <i>feeling.</i><br />We’ll find the rest.</h1><p>There are no wrong answers. The best dates start with what feels like you.</p><div className="planner-steps"><span className="active"><b>01</b> The feeling</span><i /><span><b>02</b> A lovely plan</span><i /><span><b>03</b> Your moment</span></div></div>
      <form className="planner-form" onSubmit={generatePlan}>
        <div className="planner-form-top"><span className="planner-sparkle"><Sparkles size={17} /></span><div><h2>Let’s make it yours.</h2><p>A few little details help us get to know your kind of lovely.</p></div><span className="form-progress">JUST A MINUTE</span></div>
        <div className="form-grid">
          <label className="form-field"><span><MapPin size={15} /> Where are you thinking?</span><input value={form.city} onChange={update('city')} placeholder="City or neighbourhood" /></label>
          <label className="form-field"><span><CalendarDays size={15} /> When shall it be?</span><input type="date" min={minimumDate} value={form.date} onChange={update('date')} /></label>
          <label className="form-field"><span><Clock3 size={15} /> A time that feels right</span><select value={form.time} onChange={update('time')}><option value="11:00">A slow late morning · 11 am</option><option value="15:00">An easy afternoon · 3 pm</option><option value="18:30">A golden-hour evening · 6:30 pm</option><option value="20:00">A proper night out · 8 pm</option></select></label>
          <label className="form-field"><span><Users size={15} /> How many lovely people?</span><select value={form.people} onChange={update('people')}>{['2', '3', '4', '5', '6'].map((number) => <option key={number} value={number}>{number} {number === '2' ? 'people, just us' : 'people'}</option>)}</select></label>
          <label className="form-field"><span>What are we celebrating?</span><select value={form.occasion} onChange={update('occasion')}>{['Just because', 'A first date', 'An anniversary', 'A birthday', 'A little surprise'].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>What sounds like your kind of date?</span><select value={form.mood} onChange={update('mood')}>{['A little of everything', 'A lovely dinner', 'A movie and a moment', 'Something adventurous', 'A coffee and a wander', 'Make something together'].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Set the scene</span><select value={form.atmosphere} onChange={update('atmosphere')}>{['Romantic', 'Fun', 'Relaxed', 'A little fancy', 'Adventurous'].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Any food thoughts or preferences?</span><input value={form.food} onChange={update('food')} placeholder="Vegetarian, Italian, anything goes…" /></label>
        </div>
        <div className="budget-field"><div><span className="budget-label">A comfortable budget for two</span><span className="budget-value">₹{Number(form.budget).toLocaleString('en-IN')}<small> total</small></span></div><input type="range" min="1000" max="15000" step="500" value={form.budget} onChange={update('budget')} aria-label="Total date budget" /><div className="range-endpoints"><span>₹1,000</span><span>₹15,000+</span></div></div>
        <div className="planner-submit"><p><span>♡</span> You’re always in the driver’s seat. This is just a little inspiration.</p><button type="submit" className="button button-dark button-large" disabled={loading || authLoading}>{loading ? <><span className="loading-dot" />Finding your lovely…</> : authLoading ? 'Checking your session…' : <>Generate my date plan <Sparkles size={16} /></>}</button></div>
      </form>
      <section className="planner-service-card" aria-label="Full service date planner details">
        <div className="planner-service-top">
          <h3>Full-Service Date Planner</h3>
          <span className="plan-badge">{selectedPlan}</span>
        </div>
        <div className="plan-options">
          {planOptions.map((plan) => (
            <button
              key={plan.name}
              type="button"
              className={`plan-option ${selectedPlan === plan.name ? 'active' : ''}`}
              onClick={() => handlePlanSelect(plan.name)}
            >
              <span className="plan-name">{plan.name}</span>
              <span className="plan-price">{plan.price}</span>
              <small>{plan.description}</small>
            </button>
          ))}
        </div>
        <ul className="concierge-feature-list">
          <li> A subscription concierge that acts as a dedicated personal date architect for both early-stage matches and committed couples.</li>
          <li> Selects customized hyper-local itineraries, from restaurant and venue suggestions to cinematic or activity-based date ideas.</li>
          <li> Directly manages booking deposits, confirmations, and partner offers without leaving the app.</li>
          <li> Monetization starts with a membership plan and includes commission-based partner bookings.</li>
        </ul>
      </section>
      {error && <p className="account-error" role="alert">{error}</p>}
      <DemoNote>{token
        ? 'AI suggestions are generated using your planning preferences. Your details are sent to the configured AI provider. Venue details, availability and prices are not verified.'
        : 'You are viewing sample plans. Sign in to generate a personalized AI plan.'}</DemoNote>
      {generatedPlan && <section className="generated-plan" id="generated-plan"><div className="generated-header"><div><Eyebrow>MADE JUST FOR YOUR KIND OF TOGETHER</Eyebrow><h2>{generatedPlan.title}</h2><p>{generatedPlan.city} <span>·</span> {generatedPlan.occasion || form.occasion} <span>·</span> For {generatedPlan.people}</p></div><span className="ai-ready"><Sparkles size={14} /> {token ? 'QWEN PLAN' : 'SAMPLE PLAN'}</span></div><div className="generated-items">{generatedPlan.items.map((item, index) => <article className="plan-stop" key={`${item.title}-${index}`}><div className="plan-time">{item.time}<span>{index < generatedPlan.items.length - 1 && <ArrowRight size={13} />}</span></div><img src={item.image} alt="" /><div className="plan-stop-copy"><span>{item.type}</span><h3>{item.title}</h3><p>{item.description}</p></div><strong>{item.cost ? `₹${Number(item.cost).toLocaleString('en-IN')}` : 'Free'}</strong></article>)}</div><div className="generated-footer"><span><Check size={15} /> Estimated total <strong>₹{generatedPlan.items.reduce((sum, item) => sum + Number(item.cost || 0), 0).toLocaleString('en-IN')}</strong> <small>of your ₹{Number(generatedPlan.budget).toLocaleString('en-IN')} budget</small></span><Link to="/itinerary" className="button button-dark">See my itinerary <ArrowRight size={15} /></Link></div><DemoNote>Recommendations and costs are illustrative only. This plan does not check live availability or create reservations.</DemoNote></section>}
    </div></div>
  )
}

export default PlannerPage
