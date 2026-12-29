const supabase = require('../supabase');

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 250;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getLimit(req) {
    const parsed = Number.parseInt(req.query.limit, 10);
    if (!Number.isInteger(parsed) || parsed < 1) return DEFAULT_LIMIT;
    return Math.min(parsed, MAX_LIMIT);
}

function isUuid(value) {
    return typeof value === 'string' && UUID_PATTERN.test(value);
}

function respondError(res, error, message) {
    console.error(`${message}:`, error.message);
    return res.status(500).json({ success: false, message });
}

function firstValue(row, keys) {
    for (const key of keys) {
        if (row[key] !== undefined && row[key] !== null) return row[key];
    }
    return null;
}

async function getAdminOverview(req, res) {
    try {
        const [users, businesses, pendingBusinesses, bookings, experiences] = await Promise.all([
            supabase.from('users').select('id', { count: 'exact', head: true }),
            supabase.from('businesses').select('id', { count: 'exact', head: true }),
            supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
            supabase.from('marketplace_bookings').select('id', { count: 'exact', head: true }),
            supabase.from('experiences').select('id', { count: 'exact', head: true })
        ]);

        const failed = [users, businesses, pendingBusinesses, bookings, experiences].find((result) => result.error);
        if (failed) return respondError(res, failed.error, 'Failed to load admin overview');

        return res.status(200).json({
            success: true,
            summary: {
                totalUsers: users.count || 0,
                totalBusinesses: businesses.count || 0,
                pendingBusinesses: pendingBusinesses.count || 0,
                totalBookings: bookings.count || 0,
                totalExperiences: experiences.count || 0,
                totalRevenue: null
            },
            revenueTrend: []
        });
    } catch (error) {
        return respondError(res, error, 'Failed to load admin overview');
    }
}

async function listUsers(req, res) {
    try {
        const { data, error, count } = await supabase
            .from('users')
            .select('id,full_name,email,city,created_at,app_role', { count: 'exact' })
            .order('created_at', { ascending: false })
            .limit(getLimit(req));

        if (error) return respondError(res, error, 'Failed to retrieve users');
        return res.status(200).json({ success: true, count: count || 0, users: data || [] });
    } catch (error) {
        return respondError(res, error, 'Failed to retrieve users');
    }
}

async function listBusinesses(req, res) {
    try {
        const { data, error, count } = await supabase
            .from('businesses')
            .select('id,name,category,description,city,address,status,created_at', { count: 'exact' })
            .order('created_at', { ascending: false })
            .limit(getLimit(req));

        if (error) return respondError(res, error, 'Failed to retrieve businesses');
        return res.status(200).json({ success: true, count: count || 0, businesses: data || [] });
    } catch (error) {
        return respondError(res, error, 'Failed to retrieve businesses');
    }
}

async function removeUser(req, res) {
    const { userId } = req.params;
    if (!isUuid(userId)) {
        return res.status(400).json({ success: false, message: 'A valid user ID is required.' });
    }

    try {
        const { data, error } = await supabase.rpc('admin_remove_user', {
            p_actor_id: req.authUserId,
            p_user_id: userId
        });
        if (error) {
            if (error.code === 'P0002') return res.status(404).json({ success: false, message: 'User not found.' });
            if (error.code === 'P0001') return res.status(409).json({ success: false, message: 'Administrator accounts cannot be removed.' });
            if (error.code === '42501') return res.status(403).json({ success: false, message: 'Administrator access is required.' });
            return respondError(res, error, 'Failed to remove user');
        }
        return res.status(200).json({ success: true, message: 'User and related data permanently removed.', result: data });
    } catch (error) {
        return respondError(res, error, 'Failed to remove user');
    }
}

async function removeBusiness(req, res) {
    const { businessId } = req.params;
    if (!isUuid(businessId)) {
        return res.status(400).json({ success: false, message: 'A valid business ID is required.' });
    }

    try {
        const { data, error } = await supabase.rpc('admin_remove_business', {
            p_actor_id: req.authUserId,
            p_business_id: businessId
        });
        if (error) {
            if (error.code === 'P0002') return res.status(404).json({ success: false, message: 'Business not found.' });
            if (error.code === '42501') return res.status(403).json({ success: false, message: 'Administrator access is required.' });
            return respondError(res, error, 'Failed to remove business');
        }
        return res.status(200).json({ success: true, message: 'Business and related data permanently removed.', result: data });
    } catch (error) {
        return respondError(res, error, 'Failed to remove business');
    }
}

async function updateBusinessStatus(req, res) {
    const { businessId } = req.params;
    const { status } = req.body || {};
    if (!isUuid(businessId) || !['approved', 'rejected'].includes(status)) {
        return res.status(400).json({
            success: false,
            message: 'A valid business ID and status (approved or rejected) are required.'
        });
    }

    try {
        const { data, error } = await supabase.rpc('admin_update_business_status', {
            p_actor_id: req.authUserId,
            p_business_id: businessId,
            p_status: status
        });
        if (error) {
            if (error.code === 'P0002') return res.status(404).json({ success: false, message: 'Business not found.' });
            return respondError(res, error, 'Failed to update business status');
        }
        return res.status(200).json({ success: true, message: 'Business status updated.', business: data });
    } catch (error) {
        return respondError(res, error, 'Failed to update business status');
    }
}

async function listBookings(req, res) {
    try {
        const { data, error, count } = await supabase
            .from('marketplace_bookings')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .limit(getLimit(req));
        if (error) return respondError(res, error, 'Failed to retrieve bookings');

        const businessesResult = await supabase.from('businesses').select('id,name');
        if (businessesResult.error) return respondError(res, businessesResult.error, 'Failed to retrieve bookings');
        const businessNames = new Map((businessesResult.data || []).map((business) => [business.id, business.name]));

        const bookings = (data || []).map((row) => ({
            id: row.id,
            business_id: row.business_id,
            business_name: businessNames.get(row.business_id) || null,
            experience_id: row.experience_id || null,
            experience_name: firstValue(row, ['experience_name', 'experience_title']) || null,
            booking_date: firstValue(row, ['booking_date', 'date']),
            status: row.status || null,
            amount: firstValue(row, ['amount', 'total_amount', 'total_price', 'price']),
            created_at: row.created_at || null
        }));

        return res.status(200).json({ success: true, count: count || 0, bookings });
    } catch (error) {
        return respondError(res, error, 'Failed to retrieve bookings');
    }
}

async function listExperiences(req, res) {
    try {
        const { data, error, count } = await supabase
            .from('experiences')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
            .limit(getLimit(req));
        if (error) return respondError(res, error, 'Failed to retrieve experiences');

        const businessesResult = await supabase.from('businesses').select('id,name');
        if (businessesResult.error) return respondError(res, businessesResult.error, 'Failed to retrieve experiences');
        const businessNames = new Map((businessesResult.data || []).map((business) => [business.id, business.name]));

        const experiences = (data || []).map((row) => ({
            id: row.id,
            business_id: row.business_id || null,
            business_name: businessNames.get(row.business_id) || null,
            name: firstValue(row, ['name', 'title']) || null,
            category: row.category || null,
            description: row.description || null,
            status: row.status || null,
            created_at: row.created_at || null
        }));

        return res.status(200).json({ success: true, count: count || 0, experiences });
    } catch (error) {
        return respondError(res, error, 'Failed to retrieve experiences');
    }
}

async function updateExperienceStatus(req, res) {
    const { experienceId } = req.params;
    const { status } = req.body || {};
    if (!isUuid(experienceId) || !['approved', 'rejected'].includes(status)) {
        return res.status(400).json({
            success: false,
            message: 'A valid experience ID and status (approved or rejected) are required.'
        });
    }

    try {
        const { data, error } = await supabase.rpc('admin_update_experience_status', {
            p_actor_id: req.authUserId,
            p_experience_id: experienceId,
            p_status: status
        });
        if (error) {
            if (error.code === 'P0002') return res.status(404).json({ success: false, message: 'Experience not found.' });
            return respondError(res, error, 'Failed to update experience status');
        }
        return res.status(200).json({ success: true, message: 'Experience status updated.', experience: data });
    } catch (error) {
        return respondError(res, error, 'Failed to update experience status');
    }
}

async function listMemberships(req, res) {
    try {
        const limit = getLimit(req);
        const [membersResult, usersResult, businessesResult] = await Promise.all([
            supabase.from('business_members').select('user_id,business_id,role,joined_at').limit(limit),
            supabase.from('users').select('id,full_name,email').limit(1000),
            supabase.from('businesses').select('id,name').limit(1000)
        ]);
        const failed = [membersResult, usersResult, businessesResult].find((result) => result.error);
        if (failed) return respondError(res, failed.error, 'Failed to retrieve business memberships');

        const users = new Map((usersResult.data || []).map((user) => [user.id, user]));
        const businesses = new Map((businessesResult.data || []).map((business) => [business.id, business]));
        const memberships = (membersResult.data || []).map((membership) => {
            const user = users.get(membership.user_id) || {};
            const business = businesses.get(membership.business_id) || {};
            return {
                user_id: membership.user_id,
                business_id: membership.business_id,
                full_name: user.full_name || null,
                email: user.email || null,
                business_name: business.name || null,
                role: membership.role,
                joined_at: membership.joined_at || null
            };
        });
        return res.status(200).json({ success: true, count: memberships.length, memberships });
    } catch (error) {
        return respondError(res, error, 'Failed to retrieve business memberships');
    }
}

async function updateMembershipRole(req, res) {
    const { businessId, userId } = req.params;
    const { role } = req.body || {};
    if (!isUuid(businessId) || !isUuid(userId) || !['owner', 'manager', 'staff'].includes(role)) {
        return res.status(400).json({
            success: false,
            message: 'Valid business and user IDs and a role (owner, manager, or staff) are required.'
        });
    }

    try {
        const { data, error } = await supabase.rpc('admin_update_business_member_role', {
            p_actor_id: req.authUserId,
            p_business_id: businessId,
            p_user_id: userId,
            p_role: role
        });
        if (error) {
            if (error.code === 'P0002') return res.status(404).json({ success: false, message: 'Business membership not found.' });
            return respondError(res, error, 'Failed to update business membership role');
        }
        return res.status(200).json({ success: true, message: 'Business membership role updated.', membership: data });
    } catch (error) {
        return respondError(res, error, 'Failed to update business membership role');
    }
}

module.exports = {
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
};
