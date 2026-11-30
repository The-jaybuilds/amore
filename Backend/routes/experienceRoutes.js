const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const {
  createExperience,
  listBusinessExperiences,
  updateExperience,
  upsertAvailability,
  listAvailability,
  listPublicExperiences,
  getPublicExperience,
} = require("../config/controllers/experienceController");

const router = express.Router();

// Public discovery — no authentication. Only approved data can be returned.
router.get("/", listPublicExperiences);
router.get("/public/:id", getPublicExperience);

// Partner management — authenticated, membership verified in controllers.
router.post("/", authenticateToken, createExperience);
router.get("/manage/:businessId", authenticateToken, listBusinessExperiences);
router.patch("/manage/:experienceId", authenticateToken, updateExperience);
router.post(
  "/manage/:experienceId/availability",
  authenticateToken,
  upsertAvailability,
);
router.get(
  "/manage/:experienceId/availability",
  authenticateToken,
  listAvailability,
);

module.exports = router;
