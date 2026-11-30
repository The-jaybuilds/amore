const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const {
  getItinerary,
  saveItinerary,
  deleteItinerary,
} = require('../config/controllers/itineraryController');

const router = express.Router();

router.get('/', authenticateToken, getItinerary);
router.put('/', authenticateToken, saveItinerary);
router.delete('/', authenticateToken, deleteItinerary);

module.exports = router;
