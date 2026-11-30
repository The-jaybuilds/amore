import { ArrowDown, ArrowRight, ArrowUpRight, Check, Compass, Heart, Sparkles, Star, Utensils, Film, Flower2,UserRound,
  Building2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { categories, experiences } from '../data/experiences'
import { ExperienceCard, Eyebrow, SectionHeading } from '../components/Shared'

const steps = [
  { number: '01', icon: Heart, title: 'Tell us what you love.', text: 'A few little details about your people, your plans and what makes a day feel like yours.' },
  { number: '02', icon: Sparkles, title: 'We make it feel like you.', text: 'Your AI concierge brings the right places, moments and timings together in one lovely plan.' },
  { number: '03', icon: Flower2, title: 'Just show up. Be there.', text: 'Your itinerary is taken care of. All that’s left is being together and making the memory.' },
]

function LandingPage() {
  return (
    <>
      <section className="hero-section">
        <div className="hero-image" role="img" aria-label="A couple enjoying an intimate evening together" />
        <div className="hero-overlay" />
        <div className="hero-content">
          <Eyebrow light>MEET. CONNECT. EXPERIENCE.</Eyebrow>
          <h1>Your perfect date,<br />planned <i>by AI.</i></h1>
          <p>From discovering unforgettable experiences to securing the perfect reservation, let your personal AI concierge handle everything.</p>
          <div className="hero-actions"><Link className="button button-cream" to="/planner">Plan my date <ArrowUpRight size={16} /></Link><Link className="hero-text-link" to="/discover">Explore experiences <ArrowRight size={15} /></Link></div>
          <div className="hero-social-proof"><div className="avatar-stack"><span>J</span><span>A</span><span>M</span><span>+</span></div><span>Little moments, thoughtfully planned.</span></div>
        </div>
        <div className="hero-caption"><span>AN EVENING, MADE YOURS</span><span>01 — 03</span></div>
        <Link to="/discover" className="hero-scroll"><ArrowDown size={15} /></Link>
      </section>

<section className="section audience-section">
  <div className="container">
    <SectionHeading
      eyebrow="WELCOME TO AMORÉ"
      title={<>How would you like to <i>experience Amoré?</i></>}
      description="Whether you're planning a lovely date or managing a business, there's a place for you here."
    />

    <div className="audience-grid">

      {/* Customer option */}
      <Link to="/discover" className="audience-card">
        <div className="audience-icon">
          <UserRound size={28} />
        </div>

        <span className="eyebrow">FOR EXPLORERS</span>

        <h3>I'm a Customer</h3>

        <p>
          Discover beautiful experiences, plan memorable dates,
          and find your next favourite place.
        </p>

        <span className="audience-link">
          Explore Amoré <ArrowUpRight size={17} />
        </span>
      </Link>

      {/* Business Partner option */}
      <Link to="/partner" className="audience-card">
        <div className="audience-icon">
          <Building2 size={28} />
        </div>

        <span className="eyebrow">FOR BUSINESS OWNERS</span>

        <h3>I'm a Business Partner</h3>

        <p>
          Manage your business, experiences, reservations,
          and AI-powered booking automation.
        </p>

        <span className="audience-link">
          Open Business Portal <ArrowUpRight size={17} />
        </span>
      </Link>

    </div>
  </div>
</section>

      <section className="intro-strip">
        <span className="intro-symbol">✳</span><p>A good date isn’t about doing more.<br /><i>It’s about being there for it.</i></p><span className="intro-signature">A little help from Amoré <Heart size={15} /></span>
      </section>

      <section className="section section-how" id="how">
        <div className="container">
          <SectionHeading eyebrow="THE ART OF A GOOD DATE" title={<>A lovely plan.<br /><i>None of the planning.</i></>} description="Thoughtful little details make all the difference. Here’s how we take care of them." />
          <div className="steps-grid">{steps.map(({ number, icon: Icon, title, text }) => <article className="step-card" key={number}><span className="step-number">{number}</span><span className="step-icon"><Icon size={20} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
        </div>
      </section>

      <section className="section section-category">
        <div className="container">
          <SectionHeading eyebrow="A WORLD OF WAYS TO CONNECT" title={<>Find your kind of <i>together.</i></>} description="The quiet corners, the big adventures, the places you’ll talk about long after." link={{ to: '/discover', label: 'Explore everything' }} />
          <div className="category-grid">{categories.map((category, index) => <Link className={`category-card category-card-${index}`} to={`/discover?category=${encodeURIComponent(category.name)}`} key={category.name}><img src={category.image} alt="" loading="lazy" /><span className="category-shade" /><span className="category-icon">{category.icon === 'Utensils' ? <Utensils size={16} /> : category.icon === 'Clapperboard' ? <Film size={16} /> : category.icon === 'Compass' ? <Compass size={16} /> : <Sparkles size={16} />}</span><span className="category-content"><strong>{category.name}</strong><small>{category.count}</small></span><ArrowUpRight size={16} className="category-arrow" /></Link>)}</div>
        </div>
      </section>

      <section className="section section-featured">
        <div className="container"><SectionHeading eyebrow="GOOD PLACES, GOOD FEELINGS" title={<>A few places to <i>fall for.</i></>} description="A little inspiration from places we think make getting together extra lovely." link={{ to: '/discover', label: 'See all experiences' }} /><div className="experience-grid">{[experiences[0], experiences[3], experiences[4]].map((item) => <ExperienceCard item={item} key={item.id} />)}</div></div>
      </section>

      <section className="section section-why">
        <div className="why-image"><img src="https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?auto=format&fit=crop&w=1400&q=85" alt="Friends sharing a joyful moment around the table" loading="lazy" /><span className="why-image-note">The best part is being there.</span></div>
        <div className="why-copy"><Eyebrow>CONSIDER US YOUR PLUS-ONE</Eyebrow><h2>More feeling.<br /><i>Less figuring it out.</i></h2><p>We believe the best dates feel effortless, even when they take a little thought. Amoré helps with the details so you can be wonderfully, gloriously present.</p><div className="why-points"><span><Check size={15} /> Plans that feel personal</span><span><Check size={15} /> Great places, thoughtfully found</span><span><Check size={15} /> Your whole evening, in one place</span><span><Check size={15} /> Always your call, never a script</span></div><Link className="text-link" to="/planner">Meet your date concierge <ArrowUpRight size={16} /></Link></div>
      </section>

      <section className="section section-testimonials"><div className="container"><SectionHeading eyebrow="KIND WORDS, JUST FOR INSPIRATION" title={<>A little love from <i>our community</i></>} description="Sample testimonials for this demo — real stories are still being written." /><div className="testimonial-grid">{[{ quote: '“We spent more time picking our outfits than planning the night. That is exactly how it should be.”', name: 'Ananya & Dev', city: 'Mumbai · sample testimonial' }, { quote: '“The little pottery class was such a surprise. We have two very wobbly mugs to prove it.”', name: 'Rhea & Kabir', city: 'Bengaluru · sample testimonial' }, { quote: '“For once, everything just flowed. Dinner, the walk, the conversation — all of it felt like us.”', name: 'Mira & Arjun', city: 'Pune · sample testimonial' }].map((item) => <article className="testimonial-card" key={item.name}><div className="stars"><Star /><Star /><Star /><Star /><Star /></div><p>{item.quote}</p><div className="testimonial-author"><span className="author-avatar">{item.name[0]}</span><span><strong>{item.name}</strong><small>{item.city}</small></span></div></article>)}</div></div></section>

      <section className="section section-pricing"><div className="container pricing-layout"><div><Eyebrow>A LITTLE MORE MAGIC</Eyebrow><h2>Lovely plans.<br /><i>Room for everyone.</i></h2><p>Get started with the good stuff, for free. Whenever you're ready for a little more, we’ll be here.</p><div className="pricing-assurance"><span><Check size={14} /> No card needed to start</span><span><Check size={14} /> No real bookings, ever</span></div></div><article className="pricing-card"><span className="pricing-sparkle"><Sparkles size={18} /></span><span className="eyebrow">YOUR NEXT CHAPTER</span><h3>Amoré Plus</h3><p className="pricing-amount">₹299 <small>/ month</small></p><p className="pricing-desc">A little extra thoughtfulness for every occasion.</p><ul><li><Check size={15} /> Unlimited personalised plans</li><li><Check size={15} /> Save all your favourite places</li><li><Check size={15} /> Special-occasion inspiration</li><li><Check size={15} /> A little more of the good stuff</li></ul><Link to="/signup" className="button button-dark pricing-cta">Start exploring <ArrowUpRight size={15} /></Link><small className="pricing-footnote">Sample pricing for demonstration only.</small></article></div></section>

      <section className="closing-cta"><div className="container closing-inner"><Eyebrow light>YOUR NEXT GOOD MEMORY IS OUT THERE</Eyebrow><h2>Make room for <i>the moment.</i></h2><p>Tell us the feeling you’re after. We’ll find the lovely little details.</p><Link className="button button-cream" to="/planner">Plan something lovely <ArrowUpRight size={16} /></Link></div></section>
    </>
  )
}

export default LandingPage
