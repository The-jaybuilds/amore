const supabase = require("../config/supabase");

const ROLE_CACHE_TTL_MS = 60 * 1000;
const roleCache = new Map();

async function getCachedRole(userId) {
  const cached = roleCache.get(userId);
  if (cached && Date.now() - cached.at < ROLE_CACHE_TTL_MS) {
    return cached.role;
  }

  const { data: user, error } = await supabase
    .from("users")
    .select("app_role")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  const role = user ? user.app_role : null;
  roleCache.set(userId, { role, at: Date.now() });
  return role;
}

// attachUserRole: loads users.app_role for the authenticated request so
// controllers can branch on it without re-querying.
const attachUserRole = async (req, res, next) => {
  try {
    req.appRole = await getCachedRole(req.authUserId);
    return next();
  } catch (error) {
    console.error("Role lookup error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to verify account role",
    });
  }
};

// requireRole(role): platform-level role gate (customer/partner/admin).
const requireRole = (...allowedRoles) => [
  attachUserRole,
  (req, res, next) => {
    if (!req.appRole || !allowedRoles.includes(req.appRole)) {
      return res.status(403).json({
        success: false,
        message: `This action requires one of these account roles: ${allowedRoles.join(", ")}.`,
      });
    }
    return next();
  },
];

// requirePartner: only partner (or admin) accounts may act as businesses.
const requirePartner = requireRole("partner", "admin");

module.exports = { attachUserRole, requireRole, requirePartner };
