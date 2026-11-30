import { useEffect, useMemo, useState } from 'react'
import { Search, SlidersHorizontal, MapPin, X } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { categories, experiences as demoExperiences } from '../data/experiences'
import { getPublicExperiences } from '../api/experiences'
import { DemoNote, ExperienceCard, PageIntro } from '../components/Shared'

function DiscoverPage() {
  const [searchParams] = useSearchParams()
  const initialCategory = searchParams.get('category') || 'All experiences'
  const [category, setCategory] = useState(initialCategory)
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('')
  const [maxPrice, setMaxPrice] = useState('6000')
  const [minRating, setMinRating] = useState('0')
  const [apiState, setApiState] = useState({ live: [], loading: true, error: '' })

  // Real experiences from the public API (approved businesses + approved listings only).
  useEffect(() => {
    let active = true
    getPublicExperiences({ limit: 50 })
      .then((result) => {
        if (active) setApiState({ live: result.experiences, loading: false, error: '' })
      })
      .catch((requestError) => {
        if (active) setApiState({ live: [], loading: false, error: requestError.message })
      })
    return () => { active = false }
  }, [])

  // Demo catalogue is shown only while the backend is unreachable, and clearly labelled.
  const usingDemo = !apiState.loading && Boolean(apiState.error)
  const source = usingDemo ? demoExperiences : apiState.live
  const categoriesList = ['All experiences', ...categories.map(({ name }) => name), 'Nightlife']
  const results = useMemo(() => source.filter((item) => {
    const query = search.toLowerCase().trim()
    return (category === 'All experiences' || item.category === category)
      && (!query || `${item.name} ${item.description} ${item.category} ${item.location}`.toLowerCase().includes(query))
      && (!location || item.location.toLowerCase().includes(location.toLowerCase()))
      && item.price <= Number(maxPrice)
      && (!minRating || Number(minRating) === 0 || (item.rating || 0) >= Number(minRating))
  }), [source, category, search, location, maxPrice, minRating])

  return (
    <div className="page-shell">
      <div className="container">
        <PageIntro eyebrow="GOOD PLACES, JUST AROUND THE CORNER" title={<>Find a place to <i>feel something.</i></>} description="Little cafés, big skies, and all the in-between moments. Find somewhere lovely to start." />
        <div className="discover-search"><div className="search-field"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try “sunset”, “pasta” or “something new”" aria-label="Search experiences" /><button className="button button-dark" onClick={() => document.getElementById('experience-results')?.scrollIntoView({ behavior: 'smooth' })}>Find my feeling</button></div><label className="location-field"><MapPin size={16} /><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Any city or neighbourhood" aria-label="Filter by location" /></label></div>
        <div className="discover-layout">
          <aside className="filter-panel"><div className="filter-title"><SlidersHorizontal size={17} /><strong>A few little filters</strong></div><label className="filter-label">THE KIND OF DATE<input type="hidden" value={category} readOnly /></label><div className="filter-categories">{categoriesList.map((item) => <button key={item} className={category === item ? 'filter-chip active' : 'filter-chip'} onClick={() => setCategory(item)}>{item}</button>)}</div><label className="filter-label price-label">A LITTLE SPENDING ROOM<span>Up to ₹{Number(maxPrice).toLocaleString('en-IN')}</span></label><input className="range-input" type="range" min="500" max="6000" step="250" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} aria-label="Maximum price" /><div className="range-endpoints"><span>₹500</span><span>₹6,000+</span></div><label className="filter-label rating-label">ONLY THE LOVELY ONES<select className="filter-select" value={minRating} onChange={(event) => setMinRating(event.target.value)}><option value="0">Any guest rating</option><option value="4.6">4.6+ stars</option><option value="4.8">4.8+ stars</option><option value="4.9">4.9+ stars</option></select></label><button className="clear-filters" onClick={() => { setCategory('All experiences'); setLocation(''); setSearch(''); setMaxPrice('6000'); setMinRating('0') }}><X size={14} /> Clear all filters</button></aside>
          <section className="discover-results" id="experience-results"><div className="results-top"><span><strong>{results.length}</strong> lovely {results.length === 1 ? 'find' : 'finds'} for you</span><span>Thoughtfully picked <span className="result-sparkle">✳</span></span></div>{apiState.loading ? <div className="empty-state"><h3>Finding lovely places…</h3><p>Loading experiences from the marketplace.</p></div> : results.length ? <div className="experience-grid discover-grid">{results.map((item) => <ExperienceCard item={item} key={item.id} />)}</div> : <div className="empty-state"><span className="empty-icon"><Search size={20} /></span><h3>Nothing just yet.</h3><p>Try a different search or open up your filters to find your kind of lovely.</p><button className="button button-dark" onClick={() => { setCategory('All experiences'); setLocation(''); setSearch(''); setMaxPrice('6000'); setMinRating('0') }}>Show me everything</button></div>}</section>
        </div>
        <DemoNote>{usingDemo
          ? `Live marketplace data is unavailable (${apiState.error}). Showing the labelled demo catalogue instead.`
          : 'Experiences shown are live marketplace listings from approved businesses. Ratings come from the demo catalogue until reviews are collected.'}</DemoNote>
      </div>
    </div>
  )
}

export default DiscoverPage
