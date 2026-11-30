const express = require('express');
const router = express.Router();

const authenticateToken = require('../middleware/authMiddleware');

const {
    getMyBusinesses
} = require('../config/controllers/businesscontroller');
const { requirePartner } = require('../middleware/requireRole');
const {
    registerBusiness,
    getBusinessProfile,
    updateBusinessProfile
} = require('../config/controllers/marketplaceController');

// Get all businesses belonging to the logged-in user
router.get('/my', authenticateToken, getMyBusinesses);

// Register a business (RBAC: partner/admin accounts only); the caller becomes
// its owner with status pending until an administrator approves it.
router.post('/', authenticateToken, ...requirePartner, registerBusiness);

// Business profile for members of the business.
router.get('/:businessId', authenticateToken, getBusinessProfile);

// Edit business profile (owner/manager only, verified in controller).
router.patch('/:businessId', authenticateToken, updateBusinessProfile);

module.exports = router;