import { Heart, Star, ArrowUpRight, MapPin } from 'lucide-react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { useConcierge } from '../context/useConcierge'

export function Eyebrow({ children, light = false }) {
  return <span className={`eyebrow ${light ? 'eyebrow-light' : ''}`}>{children}</span>
}

export function SectionHeading({ eyebrow, title, description, link, light = false }) {
  return (
    <div className={`section-heading ${light ? 'section-heading-light' : ''}`}>
      <div><Eyebrow light={light}>{eyebrow}</Eyebrow><h2>{title}</h2>{description && <p>{description}</p>}</div>
      {link && <Link className="text-link" to={link.to}>{link.label}<ArrowUpRight size={16} /></Link>}
    </div>
  )
}

export function ExperienceCard({ item, horizontal = false }) {
  const { wishlist, toggleWishlist, favoritesLoading } = useConcierge()
  const saved = wishlist.includes(item.id)
  const imageUrl = item.image_url || item.image
  const price = Number(item.price) || 0
  const destination = item.category === 'Restaurants'
    ? `/discover/${item.id}`
    : item.category === 'Cinemas'
      ? '/movies'
      : `/discover/${item.id}`
  return (
    <motion.article
      className={`experience-card ${horizontal ? 'experience-horizontal' : ''}`}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.35 }}
    >
      <Link to={destination} className="experience-image">
        <img src={imageUrl} alt={item.name} loading="lazy" />
        {item.tag && <span className="image-tag">{item.tag}</span>}
      </Link>
      <button className={`favorite-button ${saved ? 'is-saved' : ''}`} onClick={() => toggleWishlist(item.id)} disabled={favoritesLoading} aria-label={saved ? `Remove ${item.name} from saved experiences` : `Save ${item.name}`}>
        <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <div className="experience-info">
        <div className="experience-meta"><span>{item.category}</span><span><Star size={13} fill="currentColor" /> {item.rating ?? 'New'} {item.reviews ? <small>({item.reviews})</small> : null}</span></div>
        <Link className="experience-name" to={destination}>{item.name}</Link>
        <span className="experience-location"><MapPin size={13} />{item.location || 'Location to be confirmed'}</span>
        <p>{item.description}</p>
        <div className="experience-bottom"><span>From <strong>₹{price.toLocaleString('en-IN')}</strong> <small>/ couple</small></span><Link to={destination} aria-label={`Explore ${item.name}`}><ArrowUpRight size={16} /></Link></div>
      </div>
    </motion.article>
  )
}

export function DemoNote({ children = 'Demo availability only. No real reservations or payments are made.' }) {
  return <div className="demo-note"><span>i</span><span>{children}</span></div>
}

export function PageIntro({ eyebrow, title, description }) {
  return <div className="page-intro"><Eyebrow>{eyebrow}</Eyebrow><h1>{title}</h1><p>{description}</p></div>
}

export function EmptyState({ title, text, to, action }) {
  return <div className="empty-state"><span className="empty-icon"><Heart size={20} /></span><h3>{title}</h3><p>{text}</p>{to && <Link to={to} className="button button-dark">{action || 'Explore experiences'}<ArrowUpRight size={15} /></Link>}</div>
}
