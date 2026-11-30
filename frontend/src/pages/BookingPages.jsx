import { useMemo, useState } from 'react'
import { ArrowRight, ArrowUpRight, CalendarDays, Check, Clock3, Film, MapPin, Users, Utensils } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useConcierge } from '../context/useConcierge'
import { experiences, movies } from '../data/experiences'
import { DemoNote, EmptyState, Eyebrow, ExperienceCard, PageIntro } from '../components/Shared'

const tableTimes = ['18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00']
const minimumDate = new Date().toISOString().slice(0, 10)

export function RestaurantsPage() {
  const [cuisine, setCuisine] = useState('Everything lovely')
  const [price, setPrice] = useState('All budgets')
  const [selected, setSelected] = useState(null)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [guests, setGuests] = useState('2')
  const [confirmed, setConfirmed] = useState(false)
  const { setItinerary, notify } = useConcierge()
  const restaurants = useMemo(() => experiences.filter((item) => item.category === 'Restaurants').filter((item) => {
    const matchesCuisine = cuisine === 'Everything lovely' || (cuisine === 'Italian' ? item.id === 'sorella' : item.id === 'skyline')
    const matchesPrice = price === 'All budgets' || (price === 'Easy on the wallet' ? item.price <= 1800 : item.price > 1800)
    return matchesCuisine && matchesPrice
  }), [cuisine, price])

  function reserveTable(event) {
    event.preventDefault()
    if (!selected || !time) return
    const next = {
      title: `Dinner at ${selected.name}`,
      city: selected.location.split(', ').at(-1),
      date: date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      time,
      budget: selected.price,
      people: Number(guests),
      items: [{ title: selected.name, type: `Table for ${guests} · ${time}`, time, cost: selected.price, image: selected.image }],
    }
    setItinerary(next)
    setConfirmed(true)
    notify('Your demo table is in your itinerary')
  }

  return (
    <div className="page-shell"><div className="container">
      <PageIntro eyebrow="SOMETHING GOOD IS ON THE MENU" title={<>A table for <i>your kind of evening.</i></>} description="A candlelit corner, a little clink of glasses, no rush to go anywhere. Find a table that feels like you." />
      <div className="booking-toolbar"><label className="booking-select"><Utensils size={15} /><select aria-label="Filter cuisine" value={cuisine} onChange={(event) => setCuisine(event.target.value)}><option>Everything lovely</option><option>Italian</option><option>Modern Indian</option></select></label><label className="booking-select"><span className="currency-mark">₹</span><select aria-label="Filter by price" value={price} onChange={(event) => setPrice(event.target.value)}><option>All budgets</option><option>Easy on the wallet</option><option>A little fancy</option></select></label><span className="toolbar-note"><span className="live-dot" /> Sample places, thoughtfully picked</span></div>
      {confirmed ? <section className="confirmation-card"><span className="confirmation-icon"><Check size={23} /></span><Eyebrow>LOOKS LIKE A LOVELY EVENING</Eyebrow><h2>Your table is on your itinerary.</h2><p>{selected.name} · {date || 'Tomorrow'} at {time} · Table for {guests}</p><DemoNote>This is a demo reservation only. No table has been booked with the restaurant.</DemoNote><div className="confirmation-actions"><Link className="button button-dark" to="/itinerary">View my itinerary <ArrowRight size={15} /></Link><button className="text-link" onClick={() => { setConfirmed(false); setSelected(null) }}>Pick another place</button></div></section> : <div className="restaurant-layout"><div className="experience-grid restaurant-grid">{restaurants.map((item) => <div key={item.id} className="restaurant-item"><ExperienceCard item={item} /><button className="button button-outline restaurant-select" onClick={() => { setSelected(item); setTime('') }}>See table times <ArrowRight size={15} /></button></div>)}</div>{selected && <form className="reservation-panel" onSubmit={reserveTable}><div className="reservation-heading"><div><Eyebrow>A TABLE AT {selected.name.toUpperCase()}</Eyebrow><h2>Make an evening of it.</h2></div><button type="button" className="panel-close" aria-label="Close reservation details" onClick={() => setSelected(null)}>×</button></div><div className="reservation-fields"><label className="form-field"><span><CalendarDays size={15} /> Pick a date</span><input type="date" min={minimumDate} value={date} onChange={(event) => setDate(event.target.value)} /></label><label className="form-field"><span><Users size={15} /> Your table is for</span><select value={guests} onChange={(event) => setGuests(event.target.value)}>{['2', '3', '4', '5', '6'].map((number) => <option value={number} key={number}>{number} guests</option>)}</select></label></div><span className="form-field-title"><Clock3 size={15} /> Choose a time that suits</span><div className="time-slots">{tableTimes.map((slot, index) => <button type="button" key={slot} className={`time-slot ${time === slot ? 'selected' : ''} ${index === 2 || index === 5 ? 'slot-limited' : ''}`} onClick={() => setTime(slot)}>{slot}</button>)}</div><div className="availability-note"><span className="live-dot" /> All time slots show simulated availability</div><div className="reservation-total"><span>Estimated for two <small> · no payment taken</small></span><strong>₹{selected.price.toLocaleString('en-IN')}</strong></div><button className="button button-dark button-large" disabled={!time}>Add this evening to my itinerary <ArrowRight size={15} /></button></form>}</div>}
      {!confirmed && <DemoNote>Restaurant details, estimated prices and available tables are sample demo data. No reservation is made.</DemoNote>}
    </div></div>
  )
}

export function MoviesPage() {
  const [genre, setGenre] = useState('All films')
  const [movieId, setMovieId] = useState(movies[0].id)
  const [cinema, setCinema] = useState('Afterglow Cinema · Lower Parel')
  const [date, setDate] = useState('')
  const [showtime, setShowtime] = useState('')
  const [seats, setSeats] = useState([])
  const [confirmed, setConfirmed] = useState(false)
  const { setItinerary, notify } = useConcierge()
  const visibleMovies = movies.filter((movie) => genre === 'All films' || movie.genre === genre)
  const activeMovie = movies.find((movie) => movie.id === movieId)

  function toggleSeat(seat) {
    setSeats((current) => current.includes(seat) ? current.filter((value) => value !== seat) : current.length < 6 ? [...current, seat] : current)
  }

  function confirmTickets() {
    if (!activeMovie || !showtime || !seats.length) return
    setItinerary({
      title: `A movie date: ${activeMovie.title}`,
      city: cinema.split(' · ').at(-1),
      date: date || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      time: showtime,
      budget: activeMovie.price * seats.length,
      people: seats.length,
      items: [{ title: activeMovie.title, type: `${cinema} · Seats ${seats.join(', ')}`, time: showtime, cost: activeMovie.price * seats.length, image: activeMovie.image }],
    })
    setConfirmed(true)
    notify('Your movie date is in your itinerary')
  }

  return (
    <div className="page-shell"><div className="container"><PageIntro eyebrow="LIGHTS DOWN, WORLD OFF" title={<>Pick a film. <i>Find your moment.</i></>} description="The right film, two seats together, and nowhere else you need to be." />
      {confirmed ? <section className="confirmation-card"><span className="confirmation-icon"><Check size={23} /></span><Eyebrow>THAT'S A DATE</Eyebrow><h2>Your {seats.length === 1 ? 'seat is' : 'seats are'} on the itinerary.</h2><p>{activeMovie.title} · {showtime} · Seats {seats.join(', ')}</p><DemoNote>Sample ticket confirmation only. No real tickets were booked and no payment was taken.</DemoNote><div className="confirmation-actions"><Link to="/itinerary" className="button button-dark">View my itinerary <ArrowRight size={15} /></Link><button className="text-link" onClick={() => { setConfirmed(false); setSeats([]) }}>Choose another film</button></div></section> : <>
        <div className="movie-filters">{['All films', 'Romance', 'Drama', 'Comedy'].map((item) => <button key={item} className={`filter-chip ${genre === item ? 'active' : ''}`} onClick={() => setGenre(item)}>{item}</button>)}<span><Film size={15} /> ALL SHOWTIMES ARE SIMULATED</span></div>
        <div className="movie-grid">{visibleMovies.map((movie) => <button className={`movie-card ${movieId === movie.id ? 'movie-selected' : ''}`} key={movie.id} onClick={() => { setMovieId(movie.id); setSeats([]); setShowtime('') }}><img src={movie.image} alt="" /><span className="movie-card-copy"><strong>{movie.title}</strong><small>{movie.genre} <i>·</i> {movie.duration} <i>·</i> {movie.rating}</small></span><span className="movie-price">From ₹{movie.price}</span></button>)}</div>
        <div className="movie-booking-layout"><div className="cinema-panel"><div className="booking-section-title"><span className="section-icon"><Film size={17} /></span><div><h2>Make it a movie date.</h2><p>Choose your cinema, a day and your seats together.</p></div></div><div className="movie-form-row"><label className="form-field"><span><MapPin size={15} /> The cinema</span><select value={cinema} onChange={(event) => setCinema(event.target.value)}><option>Afterglow Cinema · Lower Parel</option><option>Starlight Screens · Bandra West</option><option>Art House · Fort</option></select></label><label className="form-field"><span><CalendarDays size={15} /> Pick a day</span><input type="date" min={minimumDate} value={date} onChange={(event) => setDate(event.target.value)} /></label></div><span className="form-field-title"><Clock3 size={15} /> Find a showtime</span><div className="time-slots movie-times">{['12:15', '15:30', '18:45', '21:15'].map((slot) => <button className={`time-slot ${showtime === slot ? 'selected' : ''}`} key={slot} onClick={() => setShowtime(slot)}>{slot}</button>)}</div><div className="seat-heading"><span className="form-field-title">Pick your seats <small>· select up to 6</small></span><div className="seat-legend"><span><i /> Available</span><span><i className="seat-chosen" /> Yours</span><span><i className="seat-taken" /> Taken</span></div></div><div className="screen-line"><span>SCREEN</span></div><div className="seat-grid">{Array.from({ length: 5 }, (_, row) => <div className="seat-row" key={row}><small>{String.fromCharCode(65 + row)}</small>{Array.from({ length: 8 }, (_, col) => { const name = `${String.fromCharCode(65 + row)}${col + 1}`; const taken = (row === 1 && col === 2) || (row === 2 && col === 6) || (row === 3 && col === 1) || (row === 4 && col === 5); return <button aria-label={`Seat ${name}${taken ? ', unavailable' : ''}`} disabled={taken} onClick={() => toggleSeat(name)} className={`seat ${taken ? 'seat-taken' : seats.includes(name) ? 'seat-chosen' : ''}`} key={name}>{col + 1}</button> })}<small>{String.fromCharCode(65 + row)}</small></div>)}</div><div className="seat-legend seat-legend-mobile"><span><i /> Available</span><span><i className="seat-chosen" /> Yours</span><span><i className="seat-taken" /> Taken</span></div></div>
          <aside className="ticket-summary"><span className="eyebrow">YOUR LITTLE MOVIE DATE</span><div className="ticket-movie"><img src={activeMovie.image} alt="" /><div><strong>{activeMovie.title}</strong><small>{activeMovie.genre} · {activeMovie.duration}</small></div></div><div className="ticket-detail"><span>Cinema</span><strong>{cinema.split(' · ')[0]}</strong></div><div className="ticket-detail"><span>Date & time</span><strong>{date || 'Pick a day'}{showtime && ` · ${showtime}`}</strong></div><div className="ticket-detail"><span>Your seats</span><strong>{seats.length ? seats.join(', ') : 'None just yet'}</strong></div><div className="ticket-total"><span>{seats.length || 0} tickets <small>· demo price</small></span><strong>₹{activeMovie.price * seats.length}</strong></div><button className="button button-dark button-large" disabled={!showtime || !seats.length} onClick={confirmTickets}>Add movie date to itinerary <ArrowRight size={15} /></button><small className="ticket-fineprint">This is a demo. No tickets or payments.</small></aside></div>
        <DemoNote>Movies, cinema schedules, seat availability and prices are sample data. No tickets are issued.</DemoNote>
      </>}</div></div>
  )
}

export function ItineraryPage() {
  const { itinerary, setItinerary, itineraryLoading, itineraryError, notify } = useConcierge()
  const total = itinerary?.items?.reduce((sum, item) => sum + Number(item.cost || 0), 0) || 0
  if (itineraryLoading) return <div className="page-shell"><div className="container"><PageIntro eyebrow="THE PLAN, ALL IN ONE PLACE" title={<>One moment, <i>please.</i></>} description="We’re loading your saved itinerary." /></div></div>
  if (!itinerary) return <div className="page-shell"><div className="container"><PageIntro eyebrow="THE PLAN, ALL IN ONE PLACE" title={<>A little room for <i>something lovely.</i></>} description="Your next little adventure will show up here when you’re ready." />{itineraryError && <p className="account-error" role="alert">{itineraryError}</p>}<EmptyState title="Your next good memory starts here." text="Plan a whole date from scratch, find a dinner table or pick a movie for two." to="/planner" action="Plan my date" /><div className="itinerary-alternatives"><Link to="/restaurants" className="button button-outline">Find a dinner table <Utensils size={15} /></Link><Link to="/movies" className="button button-outline">Pick a movie <Film size={15} /></Link></div></div></div>

  return <div className="page-shell"><div className="container"><PageIntro eyebrow="THE PLAN, ALL IN ONE PLACE" title={<>Your little <i>plan together.</i></>} description="The details are in place. Now you can be right here for all of it." />{itineraryError && <p className="account-error" role="alert">{itineraryError}</p>}<div className="itinerary-summary"><div className="itinerary-summary-top"><div><span className="eyebrow">A DATE PLAN FOR YOU</span><h2>{itinerary.title || 'A lovely little date'}</h2><p><CalendarDays size={14} /> {itinerary.date || 'A day to remember'} <span>·</span><MapPin size={14} /> {itinerary.city || 'A place to explore'} <span>·</span><Users size={14} /> {itinerary.people || 2} people</p></div><span className="demo-status"><span className="live-dot" /> DEMO PLAN</span></div><div className="itinerary-budget"><div><span>Estimated total</span><strong>₹{total.toLocaleString('en-IN')}</strong></div><div className="budget-track"><span style={{ width: `${Math.min(100, (total / Math.max(1, itinerary.budget || total)) * 100)}%` }} /></div><small>Of your ₹{Number(itinerary.budget || total).toLocaleString('en-IN')} budget <span>· all amounts are estimates</span></small></div><div className="timeline">{itinerary.items?.map((item, index) =>   <article className="timeline-item" key={`${item.title}-${index}`}><div className="timeline-time"><strong>{item.time || 'Later'}</strong><span>{index < itinerary.items.length - 1 && <i />}</span></div><div className="timeline-dot"><span>{item.type?.toLowerCase().includes('movie') ? <Film size={15} /> : item.type?.toLowerCase().includes('walk') ? <MapPin size={15} /> : <Utensils size={15} />}</span></div><div className="timeline-card"><img src={item.image} alt="" /><div className="timeline-card-copy"><span>{item.type || 'A moment together'}</span><h3>{item.title}</h3><div><Clock3 size={13} /> {item.description || 'A little time, just for you'}</div></div><strong className="timeline-cost">{item.cost ? `₹${Number(item.cost).toLocaleString('en-IN')}` : 'A lovely free moment'}</strong><span className="timeline-booking"><span className="demo-booking-dot" /> DEMO</span></div></article>)}</div><div className="itinerary-actions"><Link to="/planner" className="button button-outline">Edit your plan <ArrowUpRight size={15} /></Link><button className="cancel-demo" onClick={() => { setItinerary(null); notify('Your itinerary has been cleared') }}>Clear itinerary</button></div></div><DemoNote>Plans are saved to your account when you’re logged in. Any venue, ticket or availability details are still illustrative; no real bookings or payments are made.</DemoNote></div></div>
}
