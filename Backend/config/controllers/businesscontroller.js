const supabase = require('../supabase');

const getMyBusinesses = async (req, res) => {
    try {
        const userId = req.authUserId;

        const [membershipsResult, accountResult] = await Promise.all([
            supabase.from('business_members').select(`
                role,
                joined_at,
                businesses (
                    id,
                    name,
                    category,
                    description,
                    city,
                    address,
                    status,
                    created_at
                )
            `).eq('user_id', userId),
            supabase.from('users').select('app_role, business_category').eq('id', userId).maybeSingle(),
        ]);

        const { data, error } = membershipsResult;
        const account = accountResult.data;

        if (error) {
            console.error('Get businesses error:', error.message);

            return res.status(500).json({
                success: false,
                message: 'Failed to retrieve businesses'
            });
        }

        const businesses = data.map((membership) => ({
            ...membership.businesses,
            role: membership.role,
            joined_at: membership.joined_at
        }));

        return res.status(200).json({
            success: true,
            count: businesses.length,
            businesses,
            account: account
                ? { app_role: account.app_role, business_category: account.business_category }
                : null,
        });

    } catch (error) {
        console.error('Unexpected error:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

module.exports = { getMyBusinesses };