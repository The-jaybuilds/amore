import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowRight,
  Clock3,
  Heart,
  MapPin,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import { Eyebrow, DemoNote } from "../components/Shared";
import { experiences as demoExperiences } from "../data/experiences";
import { getPublicExperience } from "../api/experiences";
import { createBooking, getSlotSeats } from "../api/bookings";
import { useConcierge } from "../context/useConcierge";
import { useAuth } from "../context/useAuth";

// Shared demo dataset, same as DiscoverPage and the booking demo pages.
// When a public experiences API exists this page should fetch by id instead.
const minimumDate = new Date().toISOString().slice(0, 10);

function ExperienceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { wishlist, toggleWishlist, favoritesLoading, setItinerary, notify } =
    useConcierge();
  const { user, token } = useAuth();
  const [guests, setGuests] = useState("2");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [apiState, setApiState] = useState({ item: null, slots: [], loading: true, error: "" });
  const [seatState, setSeatState] = useState({ slots: [], loaded: false, error: "" });
  const [booking, setBooking] = useState({ submitting: false, error: "", done: "" });

  // Live experience from the public API, with availability slots.
  useEffect(() => {
    let active = true;
    setApiState({ item: null, slots: [], loading: true, error: "" });
    getPublicExperience(id)
      .then((result) => {
        if (active) {
          setApiState({
            item: result.experience,
            slots: result.availability || [],
            loading: false,
            error: "",
          });
        }
      })
      .catch((requestError) => {
        if (active) setApiState({ item: null, slots: [], loading: false, error: requestError.message });
      });
    return () => { active = false; };
  }, [id]);

  // Live remaining-seat counts for this experience's slots.
  useEffect(() => {
    let active = true;
    getSlotSeats(id)
      .then((slots) => { if (active) setSeatState({ slots, loaded: true, error: "" }); })
      .catch((requestError) => { if (active) setSeatState({ slots: [], loaded: true, error: requestError.message }); });
    return () => { active = false; };
  }, [id]);

  const item = useMemo(() => {
    if (apiState.item) {
      return { ...apiState.item, image: apiState.item.image_url, rating: 4.8, reviews: null };
    }
    return demoExperiences.find((entry) => entry.id === id);
  }, [id, apiState.item]);

  const availableSlots = seatState.slots.length
    ? seatState.slots
    : apiState.slots.map((slot) => ({
        available_date: slot.available_date,
        time_slot: slot.time_slot,
        seats_remaining: slot.online_capacity,
      }));

  if (apiState.loading && !item) {
    return (
      <div className="page-shell detail-page">
        <div className="container">
          <div className="empty-state"><h3>Finding that lovely place…</h3><p>Loading the experience.</p></div>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="page-shell detail-page">
        <div className="container">
          <div className="empty-state">
            <span className="empty-icon">
              <Heart size={20} />
            </span>
            <h3>We couldn't find that experience.</h3>
            <p>It may have been removed, or the link is out of date.</p>
            <Link to="/discover" className="button button-dark">
              Back to discovery
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const saved = wishlist.includes(item.id);

  async function bookTable(event) {
    event.preventDefault();
    if (!date || !time) {
      setBooking({ submitting: false, error: "Pick a date and a time first.", done: "" });
      return;
    }
    // The chosen slot must be a real listed availability for that date.
    const chosenSlot = seatState.slots.find(
      (slot) => slot.available_date === date && slot.time_slot === time,
    );
    if (apiState.item && !chosenSlot) {
      setBooking({
        submitting: false,
        error: "That date and time combination is not an available slot. Pick a time from the list.",
        done: "",
      });
      return;
    }
    if (!user) {
      notify("Please log in to book a table.");
      navigate("/login", { state: { from: { pathname: `/discover/${id}` }, notice: "Please log in to book a table." } });
      return;
    }
    setBooking({ submitting: true, error: "", done: "" });
    try {
      await createBooking(token, {
        experience_id: id,
        booking_date: date,
        time_slot: time,
        guests: Number(guests),
      });
      setBooking({ submitting: false, error: "", done: `Table for ${guests} booked on ${date} at ${time}. The restaurant will confirm it shortly.` });
      notify("Booking created — the restaurant confirms it shortly.");
      // Refresh remaining seats after the reservation.
      getSlotSeats(id)
        .then((slots) => setSeatState({ slots, loaded: true, error: "" }))
        .catch(() => {});
    } catch (requestError) {
      setBooking({ submitting: false, error: requestError.message, done: "" });
    }
  }

  return (
    <div className="page-shell detail-page">
      <div className="container detail-layout">
        <div className="detail-gallery">
          <img src={item.image} alt={item.name} />
          {item.tag && <span className="image-tag">{item.tag}</span>}
          <button
            className={`favorite-button ${saved ? "is-saved" : ""}`}
            onClick={() => toggleWishlist(item.id)}
            disabled={favoritesLoading}
            aria-label={
              saved
                ? `Remove ${item.name} from saved experiences`
                : `Save ${item.name}`
            }
          >
            <Heart size={17} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>
        <div className="detail-body">
          <Eyebrow>{item.category.toUpperCase()}</Eyebrow>
          <h1>{item.name}</h1>
          <div className="detail-meta">
            <span>
              <MapPin size={15} /> {item.location}
            </span>
            <span>
              <Star size={15} fill="currentColor" /> {item.rating}{" "}
              <small>({item.reviews} reviews)</small>
            </span>
          </div>
          <p className="detail-description">{item.description}</p>
          <ul className="detail-facts">
            <li>
              <Users size={15} /> Best for couples and small groups
            </li>
            <li>
              <Clock3 size={15} /> Evening and late-morning slots, subject to
              the venue
            </li>
            <li>
              <ShieldCheck size={15} /> Approval and availability verified with
              the partner before booking
            </li>
          </ul>
          <form className="detail-booking" onSubmit={bookTable}>
            <Eyebrow>BOOK A TABLE</Eyebrow>
            <div className="detail-booking-fields">
              <label className="form-field">
                <span>
                  <Users size={15} /> Guests
                </span>
                <select
                  value={guests}
                  onChange={(event) => setGuests(event.target.value)}
                >
                  {["2", "3", "4", "5", "6"].map((number) => (
                    <option key={number} value={number}>
                      {number} guests
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>
                  <Clock3 size={15} /> Available date & time
                </span>
                <select
                  value={`${date}|${time}`}
                  onChange={(event) => {
                    const [nextDate, nextTime] = event.target.value.split("|");
                    setDate(nextDate || "");
                    setTime(nextTime || "");
                  }}
                >
                  <option value="|">Choose an available slot…</option>
                  {availableSlots.map((slot, index) => (
                    <option
                      key={`${slot.available_date}-${slot.time_slot}-${index}`}
                      value={`${slot.available_date || ""}|${slot.time_slot || slot}`}
                    >
                      {(slot.available_date || "") + " · " + (slot.time_slot || slot)}
                      {slot.seats_remaining != null
                        ? ` — ${slot.seats_remaining} seat${slot.seats_remaining === 1 ? "" : "s"} left`
                        : ""}
                    </option>
                  ))}
                </select>
                {seatState.loaded && !availableSlots.length && (
                  <small>No open slots yet — check back soon.</small>
                )}
              </label>
            </div>
            <div className="detail-booking-footer">
              <span>
                From <strong>₹{item.price.toLocaleString("en-IN")}</strong>{" "}
                <small>for {guests}</small>
              </span>
              <button
                type="submit"
                className="button button-dark button-large"
                disabled={booking.submitting || !time || !date}
              >
                {booking.submitting ? "Booking…" : "Book my table"} <ArrowRight size={15} />
              </button>
            </div>
            {booking.error && (
              <p className="account-error" role="alert">{booking.error}</p>
            )}
            {booking.done && (
              <p className="account-success" role="status">{booking.done}</p>
            )}
            {!user && (
              <small>You'll need to log in to confirm your booking.</small>
            )}
          </form>
          <DemoNote>
            {apiState.error
              ? `Live experience data is unavailable (${apiState.error}). Showing the labelled demo catalogue instead.`
              : "Availability comes from the partner's live listing. Your selection is added to your itinerary — real bookings follow the bookings API."}
          </DemoNote>
        </div>
      </div>
    </div>
  );
}

export default ExperienceDetailPage;
