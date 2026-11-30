
const supabase = require("../supabase");

// Create a new booking rule
const createBookingRule = async (req, res) => {
    try {
        const {
            business_id,
            rule_name,
            description,
            conditions,
            action
        } = req.body;

        // 1. Validate required fields
        if (
            !business_id ||
            typeof rule_name !== "string" ||
            !rule_name.trim() ||
            !action
        ) {
            return res.status(400).json({
                success: false,
                message: "Business ID, rule name and action are required."
            });
        }

        // 2. Validate action
        if (!["auto_confirm", "manual_review"].includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Invalid booking action."
            });
        }

        // 3. Validate optional description
        if (
            description !== undefined &&
            description !== null &&
            typeof description !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Description must be a string."
            });
        }

        // 4. Validate conditions
        if (
            conditions !== undefined &&
            (
                conditions === null ||
                typeof conditions !== "object" ||
                Array.isArray(conditions)
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Conditions must be a JSON object."
            });
        }

        // 5. Check business membership and permission
        const { data: membership, error: membershipError } =
            await supabase
                .from("business_members")
                .select("role")
                .eq("user_id", req.authUserId)
                .eq("business_id", business_id)
                .maybeSingle();

        if (membershipError) {
            throw membershipError;
        }

        if (
            !membership ||
            !["owner", "manager"].includes(membership.role)
        ) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to create booking rules for this business."
            });
        }

        // 6. Save the rule as a draft
        const { data, error } = await supabase
            .from("booking_rules")
            .insert({
                business_id,
                rule_name: rule_name.trim(),
                description: description?.trim() || null,
                conditions: conditions || {},
                action,
                status: "draft"
            })
            .select()
            .single();

        if (error) {
            throw error;
        }

        return res.status(201).json({
            success: true,
            message: "Booking rule created successfully.",
            rule: data
        });

    } catch (error) {
        console.error("Create booking rule error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create booking rule."
        });
    }
};

// Approve a booking rule (owner only)
const approveBookingRule = async (req, res) => {
    try {
        const { ruleId } = req.params;

        // 1. Find the booking rule
        const { data: rule, error: ruleError } = await supabase
            .from("booking_rules")
            .select("id, business_id, status")
            .eq("id", ruleId)
            .maybeSingle();

        if (ruleError) throw ruleError;

        if (!rule) {
            return res.status(404).json({
                success: false,
                message: "Booking rule not found."
            });
        }

        // 2. Check whether the logged-in user is the owner
        const { data: membership, error: membershipError } =
            await supabase
                .from("business_members")
                .select("role")
                .eq("user_id", req.authUserId)
                .eq("business_id", rule.business_id)
                .maybeSingle();

        if (membershipError) throw membershipError;

        if (!membership || membership.role !== "owner") {
            return res.status(403).json({
                success: false,
                message: "Only the business owner can approve booking rules."
            });
        }

        // 3. Only draft rules can be approved
        if (rule.status !== "draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft rules can be approved."
            });
        }

        // 4. Activate the rule and record approval details
        const { data, error } = await supabase
            .from("booking_rules")
            .update({
                status: "active",
                approved_by: req.authUserId,
                approved_at: new Date().toISOString()
            })
            .eq("id", ruleId)
            .eq("status", "draft")
            .select()
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(409).json({
                success: false,
                message: "This rule has already been modified."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Booking rule approved successfully.",
            rule: data
        });

    } catch (error) {
        console.error("Approve booking rule error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to approve booking rule."
        });
    }
};
const getBookingRules = async (req, res) => {
    try {
        const userId = req.authUserId;
        const { businessId } = req.params;

        if (
            typeof businessId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(businessId)
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid business ID is required."
            });
        }

        // Step 1: Verify business membership
        const { data: membership, error: membershipError } = await supabase
            .from('business_members')
            .select('role')
            .eq('user_id', userId)
            .eq('business_id', businessId)
            .maybeSingle();

        if (membershipError) {
            console.error('Membership error:', membershipError.message);

            return res.status(500).json({
                success: false,
                message: 'Failed to verify business membership'
            });
        }

        if (!membership) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to access this business'
            });
        }

        // Step 2: Retrieve booking rules
        const { data: rules, error: rulesError } = await supabase
            .from('booking_rules')
            .select('*')
            .eq('business_id', businessId)
            .order('created_at', { ascending: false });

        if (rulesError) {
            console.error('Booking rules error:', rulesError.message);

            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve booking rules'
            });
        }

        // Step 3: Return the rules
        return res.status(200).json({
            success: true,
            count: rules.length,
            rules
        });

    } catch (error) {
        console.error('Unexpected error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};
module.exports = {
    createBookingRule,
    approveBookingRule,
    getBookingRules
};
