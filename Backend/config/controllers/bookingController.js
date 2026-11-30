




const supabase = require("../supabase");

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/bookings/seats/:experienceId — public remaining-seat counts per slot.
const listSlotSeats = async (req, res) => {
  const { experienceId } = req.params;
  if (!UUID_PATTERN.test(experienceId)) {
    return res
      .status(400)
      .json({ success: false, message: "A valid experience ID is required." });
  }

  try {
    const { data, error } = await supabase.rpc("public_slot_seats", {
      p_experience_id: experienceId,
    });

    if (error) {
      console.error("Slot seats error:", error.message);
      if (error.code === "PGRST202" || error.code === "42883") {
        return res.status(503).json({
          success: false,
          message: "Marketplace booking SQL is not installed. Apply the documented SQL migrations.",
        });
      }
      return res
        .status(500)
        .json({ success: false, message: "Failed to retrieve seats." });
    }

    const slots = (data || []).filter((slot) => slot.seats_remaining > 0);
    return res
      .status(200)
      .json({ success: true, count: slots.length, slots });
  } catch (error) {
    console.error("Slot seats error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to retrieve seats." });
  }
};

// POST /api/bookings — create a customer booking for an experience slot.
const createBooking = async (req, res) => {
  try {
    const {
      experience_id: experienceId,
      booking_date: bookingDate,
      time_slot: timeSlot,
      guests,
    } = req.body || {};

    if (!experienceId || !UUID_PATTERN.test(experienceId)) {
      return res
        .status(400)
        .json({ success: false, message: "A valid experience ID is required." });
    }
    if (
      typeof bookingDate !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)
    ) {
      return res
        .status(400)
        .json({ success: false, message: "A booking date (YYYY-MM-DD) is required." });
    }
    if (typeof timeSlot !== "string" || !timeSlot.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "A time slot is required." });
    }
    const parsedGuests = Number(guests);
    if (!Number.isInteger(parsedGuests) || parsedGuests < 1 || parsedGuests > 20) {
      return res
        .status(400)
        .json({ success: false, message: "Guests must be between 1 and 20." });
    }

    const { data, error } = await supabase.rpc("create_customer_booking", {
      p_actor_id: req.authUserId,
      p_experience_id: experienceId,
      p_booking_date: bookingDate,
      p_time_slot: timeSlot.trim(),
      p_guests: parsedGuests,
      p_amount: null,
    });

    if (error) {
      console.error("Create booking error:", error.message);
      if (error.code === "P0002") {
        return res
          .status(404)
          .json({ success: false, message: "No availability for that date and time." });
      }
      if (error.code === "23514" || error.code === "22023") {
        return res.status(409).json({ success: false, message: error.message });
      }
      return res
        .status(500)
        .json({ success: false, message: "Failed to create booking." });
    }

    return res.status(201).json({
      success: true,
      message: "Booking created. The restaurant will confirm it shortly.",
      booking: data,
    });
  } catch (error) {
    console.error("Create booking error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to create booking." });
  }
};

// GET /api/bookings/my — customer view of own bookings.
const listMyBookings = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("marketplace_bookings")
      .select(
        "id, business_id, experience_id, booking_date, time_slot, guests, amount, status, created_at"
      )
      .eq("user_id", req.authUserId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw error;

    return res
      .status(200)
      .json({ success: true, count: (data || []).length, bookings: data || [] });
  } catch (error) {
    console.error("List my bookings error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to retrieve bookings." });
  }
};

// GET /api/bookings/business/:businessId — partner view of marketplace bookings
// for one business. Membership (any role) in that business is required.
const DEFAULT_BOOKINGS_LIMIT = 100;
const MAX_BOOKINGS_LIMIT = 250;

function bookingsLimit(req) {
  const parsed = Number.parseInt(req.query.limit, 10);
  if (!Number.isInteger(parsed) || parsed < 1) return DEFAULT_BOOKINGS_LIMIT;
  return Math.min(parsed, MAX_BOOKINGS_LIMIT);
}

async function getMembershipRole(userId, businessId) {
  const { data, error } = await supabase
    .from("business_members")
    .select("role")
    .eq("user_id", userId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (error) throw error;
  return data?.role || null;
}

const listBusinessBookings = async (req, res) => {
  const { businessId } = req.params;
  if (!UUID_PATTERN.test(businessId)) {
    return res
      .status(400)
      .json({ success: false, message: "A valid business ID is required." });
  }

  try {
    let role;
    try {
      role = await getMembershipRole(req.authUserId, businessId);
    } catch (membershipError) {
      console.error("Partner bookings membership error:", membershipError.message);
      return res
        .status(500)
        .json({ success: false, message: "Failed to verify business access." });
    }
    if (!role) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this business's bookings.",
      });
    }

    const limit = bookingsLimit(req);
    const { data, error } = await supabase
      .from("marketplace_bookings")
      .select(
        "id, user_id, experience_id, booking_date, time_slot, guests, amount, status, created_at"
      )
      .eq("business_id", businessId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Partner bookings error:", error.message);
      if (error.code === "PGRST205" || error.code === "42P01") {
        return res.status(503).json({
          success: false,
          message:
            "Marketplace booking SQL is not installed. Apply the documented SQL migrations.",
        });
      }
      return res
        .status(500)
        .json({ success: false, message: "Failed to retrieve bookings." });
    }

    const bookings = (data || []).map((row) => ({
      id: row.id,
      experience_id: row.experience_id,
      booking_date: row.booking_date,
      time_slot: row.time_slot,
      guests: row.guests,
      amount: row.amount,
      status: row.status,
      created_at: row.created_at,
    }));

    return res
      .status(200)
      .json({ success: true, count: bookings.length, bookings });
  } catch (error) {
    console.error("Partner bookings error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to retrieve bookings." });
  }
};

module.exports = {
  listSlotSeats,
  createBooking,
  listMyBookings,
  listBusinessBookings,
};
