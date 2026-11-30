const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const {
  getFavorites,
  addFavorite,
  removeFavorite,
} = require('../config/controllers/favoriteController');

const router = express.Router();

router.get('/', authenticateToken, getFavorites);
router.put('/:experienceId', authenticateToken, addFavorite);
router.delete('/:experienceId', authenticateToken, removeFavorite);

module.exports = router;
