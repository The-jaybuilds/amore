const supabase = require("../supabase");
const { requirePartner } = require("../../middleware/requireRole");

const BUSINESS_CATEGORIES = [
  "Restaurants", "Cinemas", "Cafes", "Adventure",
  "Workshops", "Nightlife", "Weekend getaways",
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/businesses — self-service onboarding: a partner account registers
// its own business (multi-tenant: each business is an isolated tenant) and
// becomes its owner. Customer accounts are refused.
const registerBusiness = async (req, res) => {
  try {
    const { data: account, error: accountError } = await supabase
      .from("users")
      .select("app_role, business_category")
      .eq("id", req.authUserId)
      .maybeSingle();

    if (accountError) throw accountError;

    if (!account || !['partner', 'admin'].includes(account.app_role)) {
      return res.status(403).json({
        success: false,
        message: "Only partner accounts can register a business. Create a partner account or ask an administrator for help.",
      });
    }
    const {
      name,
      category,
      description,
      city,
      address,
      contact_email,
      contact_phone,
    } = req.body || {};

    if (typeof name !== "string" || name.trim().length < 2) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Business name is required (at least 2 characters).",
        });
    }
    if (typeof category !== "string" || category.trim().length < 2) {
      return res
        .status(400)
        .json({ success: false, message: "Business category is required." });
    }

    // A partner portal is scoped to the category chosen at signup. Admins may
    // register any category on behalf of a partner.
    if (
      account.app_role !== "admin" &&
      account.business_category &&
      category.trim() !== account.business_category
    ) {
      return res.status(403).json({
        success: false,
        message: `Your partner account is scoped to the ${account.business_category} category. Register a business of that type, or contact an administrator.`,
      });
    }
    if (!BUSINESS_CATEGORIES.includes(category.trim())) {
      return res.status(400).json({
        success: false,
        message: `Category must be one of: ${BUSINESS_CATEGORIES.join(", ")}.`,
      });
    }

    const { data, error } = await supabase.rpc("register_business", {
      p_owner_id: req.authUserId,
      p_name: name.trim(),
      p_category: category.trim(),
      p_description:
        typeof description === "string" ? description.trim() : null,
      p_city: typeof city === "string" ? city.trim() : null,
      p_address: typeof address === "string" ? address.trim() : null,
      p_contact_email:
        typeof contact_email === "string" ? contact_email.trim() : null,
      p_contact_phone:
        typeof contact_phone === "string" ? contact_phone.trim() : null,
    });

    if (error) {
      console.error("Register business error:", error.message);
      return res.status(400).json({ success: false, message: error.message });
    }

    return res.status(201).json({
      success: true,
      message: "Business registered. It is pending admin approval.",
      business: data,
    });
  } catch (error) {
    console.error("Register business error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to register business." });
  }
};

// GET /api/businesses/:businessId — full profile for a business the caller belongs to.
const getBusinessProfile = async (req, res) => {
  const { businessId } = req.params;
  if (!UUID_PATTERN.test(businessId)) {
    return res
      .status(400)
      .json({ success: false, message: "A valid business ID is required." });
  }

  try {
    const { data: membership, error: membershipError } = await supabase
      .from("business_members")
      .select("role")
      .eq("user_id", req.authUserId)
      .eq("business_id", businessId)
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) {
      return res
        .status(403)
        .json({
          success: false,
          message: "You are not authorized to view this business.",
        });
    }

    const { data: business, error: businessError } = await supabase
      .from("businesses")
      .select("*")
      .eq("id", businessId)
      .maybeSingle();

    if (businessError) throw businessError;
    if (!business) {
      return res
        .status(404)
        .json({ success: false, message: "Business not found." });
    }

    return res
      .status(200)
      .json({ success: true, business, role: membership.role });
  } catch (error) {
    console.error("Get business profile error:", error.message);
    return res
      .status(500)
      .json({
        success: false,
        message: "Failed to retrieve business profile.",
      });
  }
};

// PATCH /api/businesses/:businessId — owner/manager can edit profile fields.
const updateBusinessProfile = async (req, res) => {
  const { businessId } = req.params;
  if (!UUID_PATTERN.test(businessId)) {
    return res
      .status(400)
      .json({ success: false, message: "A valid business ID is required." });
  }

  const allowed = [
    "description",
    "city",
    "address",
    "contact_email",
    "contact_phone",
  ];
  const updates = {};
  for (const field of allowed) {
    const value = req.body?.[field];
    if (value === undefined) continue;
    if (value !== null && typeof value !== "string") {
      return res
        .status(400)
        .json({ success: false, message: `${field} must be a string.` });
    }
    updates[field] = value === null ? null : value.trim();
  }

  if (!Object.keys(updates).length) {
    return res
      .status(400)
      .json({ success: false, message: "No editable fields were provided." });
  }

  try {
    const { data: membership, error: membershipError } = await supabase
      .from("business_members")
      .select("role")
      .eq("user_id", req.authUserId)
      .eq("business_id", businessId)
      .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership || !["owner", "manager"].includes(membership.role)) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Owner or manager access is required to edit this business.",
        });
    }

    const { data, error } = await supabase
      .from("businesses")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", businessId)
      .select()
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      return res
        .status(404)
        .json({ success: false, message: "Business not found." });
    }

    return res
      .status(200)
      .json({
        success: true,
        message: "Business profile updated.",
        business: data,
      });
  } catch (error) {
    console.error("Update business profile error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update business profile." });
  }
};

module.exports = {
  registerBusiness,
  getBusinessProfile,
  updateBusinessProfile,
};
