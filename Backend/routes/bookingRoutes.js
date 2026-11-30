
const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const {
  listSlotSeats,
  createBooking,
  listMyBookings,
  listBusinessBookings,
} = require("../config/controllers/bookingController");

const router = express.Router();

// Public: remaining-seat counts for an experience's slots.
router.get("/seats/:experienceId", listSlotSeats);

// Customer bookings — authenticated.
router.post("/", authenticateToken, createBooking);
router.get("/my", authenticateToken, listMyBookings);

// Partner view — authenticated, membership verified in the controller.
router.get("/business/:businessId", authenticateToken, listBusinessBookings);

module.exports = router;
