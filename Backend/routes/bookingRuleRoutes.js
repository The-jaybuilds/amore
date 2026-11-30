
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    createBookingRule,
    approveBookingRule,
    getBookingRules
} = require('../config/controllers/bookingRuleController');

// Create a booking rule (owner or manager)
router.post("/", authenticateToken, createBookingRule);

// Preferred route: GET /api/booking-rules/:businessId
router.get("/:businessId", authenticateToken, getBookingRules);

// Keep the earlier route available for existing clients.
router.get("/business/:businessId", authenticateToken, getBookingRules);

// Approve a booking rule (owner only)
router.patch("/:ruleId/approve", authenticateToken, approveBookingRule);

module.exports = router;
