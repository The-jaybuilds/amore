const express = require('express');
const { rateLimit } = require('express-rate-limit');
const authenticateToken = require('../middleware/authMiddleware');
const { generateDatePlan } = require('../config/controllers/aiController');

const router = express.Router();

const plannerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.authUserId,
  message: {
    success: false,
    message: 'You have reached the AI planning limit. Please try again in 15 minutes.',
  },
});

router.post('/plan', authenticateToken, plannerLimiter, generateDatePlan);

module.exports = router;
