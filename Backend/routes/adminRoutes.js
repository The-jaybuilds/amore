const express = require('express');
const authenticateToken = require('../middleware/authMiddleware');
const requireAdmin = require('../middleware/requireAdmin');
const {
    getAdminOverview,
    listUsers,
    listBusinesses,
    removeUser,
    removeBusiness,
    updateBusinessStatus,
    listBookings,
    listExperiences,
    updateExperienceStatus,
    listMemberships,
    updateMembershipRole
} = require('../config/controllers/adminController');

const router = express.Router();
router.use(authenticateToken, requireAdmin);

router.get('/overview', getAdminOverview);
router.get('/users', listUsers);
router.delete('/users/:userId', removeUser);
router.get('/businesses', listBusinesses);
router.delete('/businesses/:businessId', removeBusiness);
router.patch('/businesses/:businessId/status', updateBusinessStatus);
router.get('/bookings', listBookings);
router.get('/experiences', listExperiences);
router.patch('/experiences/:experienceId/status', updateExperienceStatus);
router.get('/memberships', listMemberships);
router.patch('/businesses/:businessId/members/:userId/role', updateMembershipRole);

module.exports = router;
