const supabase = require('../config/supabase');

const requireAdmin = async (req, res, next) => {
    try {
        const { data: user, error } = await supabase
            .from('users')
            .select('app_role')
            .eq('id', req.authUserId)
            .maybeSingle();

        if (error) {
            console.error('Admin role lookup error:', error.message);
            return res.status(500).json({
                success: false,
                message: 'Unable to verify administrator access'
            });
        }

        if (!user || user.app_role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Platform administrator access is required'
            });
        }

        return next();
    } catch (error) {
        console.error('Admin authorization error:', error.message);
        return res.status(500).json({
            success: false,
            message: 'Unable to verify administrator access'
        });
    }
};

module.exports = requireAdmin;
