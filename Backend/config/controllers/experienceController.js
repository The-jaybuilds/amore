const supabase = require("../supabase");

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function getMembershipRole(userId, businessId) {
  const { data, error } = await supabase
    .from("business_members")
    .select("role")
    .eq("user_id", userId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (error) throw error;
  return data?.role || null;
}

// POST /api/experiences — create a listing (draft/pending) for a business.
const createExperience = async (req, res) => {
  try {
    const {
      business_id,
      name,
      category,
      description,
      price,
      location,
      image_url,
    } = req.body || {};

    if (!business_id || !UUID_PATTERN.test(business_id)) {
      return res
        .status(400)
        .json({ success: false, message: "A valid business ID is required." });
    }
    if (typeof name !== "string" || name.trim().length < 2) {
      return res
        .status(400)
        .json({ success: false, message: "Experience name is required." });
    }
    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Price must be a non-negative number.",
        });
    }

    const role = await getMembershipRole(req.authUserId, business_id);
    if (!role || !["owner", "manager"].includes(role)) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Owner or manager access is required for this business.",
        });
    }

    const { data, error } = await supabase.rpc("partner_upsert_experience", {
      p_actor_id: req.authUserId,
      p_business_id: business_id,
      p_experience_id: null,
      p_name: name.trim(),
      p_category:
        typeof category === "string" && category.trim()
          ? category.trim()
          : "Special experiences",
      p_description:
        typeof description === "string" ? description.trim() : null,
      p_price: parsedPrice,
      p_location: typeof location === "string" ? location.trim() : null,
      p_image_url: typeof image_url === "string" ? image_url.trim() : null,
      p_status: "pending",
    });

    if (error) {
      console.error("Create experience error:", error.message);
      return res.status(400).json({ success: false, message: error.message });
    }

    return res.status(201).json({
      success: true,
      message: "Experience created and submitted for admin approval.",
      experience: data,
    });
  } catch (error) {
    console.error("Create experience error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to create experience." });
  }
};

// GET /api/experiences/manage/:businessId — partner view of own listings.
const listBusinessExperiences = async (req, res) => {
  const { businessId } = req.params;
  if (!UUID_PATTERN.test(businessId)) {
    return res
      .status(400)
      .json({ success: false, message: "A valid business ID is required." });
  }

  try {
    const role = await getMembershipRole(req.authUserId, businessId);
    if (!role) {
      return res
        .status(403)
        .json({
          success: false,
          message: "You are not authorized to view this business.",
        });
    }

    const { data, error, count } = await supabase
      .from("experiences")
      .select("*", { count: "exact" })
      .eq("business_id", businessId)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return res
      .status(200)
      .json({ success: true, count: count || 0, experiences: data || [] });
  } catch (error) {
    console.error("List business experiences error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to retrieve experiences." });
  }
};

// PATCH /api/experiences/manage/:experienceId — edit own listing. Status stays pending after edits.
const updateExperience = async (req, res) => {
  try {
    const { experienceId } = req.params;
    if (!UUID_PATTERN.test(experienceId)) {
      return res
        .status(400)
        .json({
          success: false,
          message: "A valid experience ID is required.",
        });
    }

    const { data: existing, error: existingError } = await supabase
      .from("experiences")
      .select("id, business_id")
      .eq("id", experienceId)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Experience not found." });
    }

    const role = await getMembershipRole(req.authUserId, existing.business_id);
    if (!role || !["owner", "manager"].includes(role)) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Owner or manager access is required for this business.",
        });
    }

    const body = req.body || {};
    const updates = {};
    if (body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim().length < 2) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Experience name must be at least 2 characters.",
          });
      }
      updates.name = body.name.trim();
    }
    if (body.description !== undefined)
      updates.description =
        typeof body.description === "string" ? body.description.trim() : null;
    if (body.location !== undefined)
      updates.location =
        typeof body.location === "string" ? body.location.trim() : null;
    if (body.image_url !== undefined)
      updates.image_url =
        typeof body.image_url === "string" ? body.image_url.trim() : null;
    if (body.category !== undefined) {
      if (typeof body.category !== "string" || !body.category.trim()) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Category must be a non-empty string.",
          });
      }
      updates.category = body.category.trim();
    }
    if (body.price !== undefined) {
      const parsed = Number(body.price);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Price must be a non-negative number.",
          });
      }
      updates.price = parsed;
    }
    if (!Object.keys(updates).length) {
      return res
        .status(400)
        .json({ success: false, message: "No editable fields were provided." });
    }

    const { data, error } = await supabase.rpc("partner_upsert_experience", {
      p_actor_id: req.authUserId,
      p_business_id: existing.business_id,
      p_experience_id: experienceId,
      p_name: updates.name || undefined,
      p_category: updates.category || undefined,
      p_description: updates.description || undefined,
      p_price: updates.price || undefined,
      p_location: updates.location || undefined,
      p_image_url: updates.image_url || undefined,
      p_status: "pending",
    });

    if (error) {
      console.error("Update experience error:", error.message);
      return res.status(400).json({ success: false, message: error.message });
    }

    return res
      .status(200)
      .json({
        success: true,
        message: "Experience updated and returned to admin review.",
        experience: data,
      });
  } catch (error) {
    console.error("Update experience error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to update experience." });
  }
};

// POST /api/experiences/manage/:experienceId/availability — upsert time slots.
const upsertAvailability = async (req, res) => {
  try {
    const { experienceId } = req.params;
    const slots = req.body?.slots;

    if (!UUID_PATTERN.test(experienceId)) {
      return res
        .status(400)
        .json({
          success: false,
          message: "A valid experience ID is required.",
        });
    }
    if (!Array.isArray(slots) || !slots.length) {
      return res
        .status(400)
        .json({ success: false, message: "An array of slots is required." });
    }
    for (const slot of slots) {
      if (
        !slot ||
        typeof slot.date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(slot.date) ||
        typeof slot.time !== "string" ||
        !slot.time.trim() ||
        !Number.isInteger(Number(slot.total)) ||
        Number(slot.total) < 1 ||
        !Number.isInteger(Number(slot.online)) ||
        Number(slot.online) < 0
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Each slot needs date (YYYY-MM-DD), time, total (>=1) and online (>=0) capacities.",
        });
      }
    }

    const { data: existing, error: existingError } = await supabase
      .from("experiences")
      .select("id, business_id")
      .eq("id", experienceId)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Experience not found." });
    }

    const role = await getMembershipRole(req.authUserId, existing.business_id);
    if (!role || !["owner", "manager"].includes(role)) {
      return res
        .status(403)
        .json({
          success: false,
          message: "Owner or manager access is required for this business.",
        });
    }

    const { data, error } = await supabase.rpc("partner_upsert_availability", {
      p_actor_id: req.authUserId,
      p_experience_id: experienceId,
      p_slots: slots.map((slot) => ({
        date: slot.date,
        time: slot.time.trim(),
        total: Number(slot.total),
        online: Number(slot.online),
      })),
    });

    if (error) {
      console.error("Upsert availability error:", error.message);
      return res.status(400).json({ success: false, message: error.message });
    }

    return res
      .status(200)
      .json({
        success: true,
        message: `${data} availability slots saved.`,
        saved: data,
      });
  } catch (error) {
    console.error("Upsert availability error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to save availability." });
  }
};

// GET /api/experiences/manage/:experienceId/availability — partner view of slots.
const listAvailability = async (req, res) => {
  const { experienceId } = req.params;
  if (!UUID_PATTERN.test(experienceId)) {
    return res
      .status(400)
      .json({ success: false, message: "A valid experience ID is required." });
  }

  try {
    const { data: existing, error: existingError } = await supabase
      .from("experiences")
      .select("id, business_id")
      .eq("id", experienceId)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Experience not found." });
    }

    const role = await getMembershipRole(req.authUserId, existing.business_id);
    if (!role) {
      return res
        .status(403)
        .json({
          success: false,
          message: "You are not authorized to view this business.",
        });
    }

    const { data, error } = await supabase
      .from("marketplace_availability")
      .select("*")
      .eq("experience_id", experienceId)
      .order("available_date", { ascending: true })
      .order("time_slot", { ascending: true });

    if (error) throw error;

    return res
      .status(200)
      .json({ success: true, count: (data || []).length, slots: data || [] });
  } catch (error) {
    console.error("List availability error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to retrieve availability." });
  }
};

// GET /api/experiences — public discovery. Approved experiences at approved businesses only.
const listPublicExperiences = async (req, res) => {
  try {
    const { search, category, city, minPrice, maxPrice, limit, offset } =
      req.query;
    const parsedLimit = Number.parseInt(limit, 10) || 24;

    const { data, error } = await supabase.rpc("list_public_experiences", {
      p_search:
        typeof search === "string" && search.trim() ? search.trim() : null,
      p_category:
        typeof category === "string" && category.trim()
          ? category.trim()
          : null,
      p_city: typeof city === "string" && city.trim() ? city.trim() : null,
      p_min_price:
        minPrice !== undefined && Number.isFinite(Number(minPrice))
          ? Number(minPrice)
          : null,
      p_max_price:
        maxPrice !== undefined && Number.isFinite(Number(maxPrice))
          ? Number(maxPrice)
          : null,
      p_limit: parsedLimit,
      p_offset: Number.parseInt(offset, 10) || 0,
    });

    if (error) {
      console.error("Public experiences error:", error.message);
      return res
        .status(500)
        .json({ success: false, message: "Failed to retrieve experiences." });
    }

    return res
      .status(200)
      .json({
        success: true,
        count: (data || []).length,
        experiences: data || [],
      });
  } catch (error) {
    console.error("Public experiences error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to retrieve experiences." });
  }
};

// GET /api/experiences/:id — public detail of one approved experience.
const getPublicExperience = async (req, res) => {
  try {
    const { id } = req.params;
    if (!UUID_PATTERN.test(id)) {
      return res
        .status(400)
        .json({
          success: false,
          message: "A valid experience ID is required.",
        });
    }

    const { data, error } = await supabase
      .from("experiences")
      .select(
        "id, business_id, name, category, description, price, location, image_url, status, businesses(name, city, status)",
      )
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    if (
      !data ||
      data.status !== "approved" ||
      data.businesses?.status !== "approved"
    ) {
      return res
        .status(404)
        .json({ success: false, message: "Experience not found." });
    }

    // Availability is optional: if the table is missing or errors, still show the
    // experience with an empty slot list rather than failing the whole detail page.
    let slots = [];
    const slotsResult = await supabase
      .from("marketplace_availability")
      .select("id, available_date, time_slot, total_capacity, online_capacity")
      .eq("experience_id", id)
      .gte("available_date", new Date().toISOString().slice(0, 10))
      .order("available_date", { ascending: true });

    if (slotsResult.error) {
      console.error("Public experience availability error:", slotsResult.error.message);
    } else {
      slots = slotsResult.data || [];
    }

    return res.status(200).json({
      success: true,
      experience: {
        id: data.id,
        business_id: data.business_id,
        business_name: data.businesses?.name || null,
        name: data.name,
        category: data.category,
        description: data.description,
        price: data.price,
        location: data.location,
        image_url: data.image_url,
      },
      availability: slots || [],
    });
  } catch (error) {
    console.error("Public experience detail error:", error.message);
    return res
      .status(500)
      .json({ success: false, message: "Failed to retrieve experience." });
  }
};

module.exports = {
  createExperience,
  listBusinessExperiences,
  updateExperience,
  upsertAvailability,
  listAvailability,
  listPublicExperiences,
  getPublicExperience,
};
