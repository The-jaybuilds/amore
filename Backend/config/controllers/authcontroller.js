const supabase = require('../supabase');
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createHash, randomBytes } = require('node:crypto');
const { getRedisClient } = require('../redis');
const { sendPasswordResetEmail } = require('../../service/passwordResetEmail');

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Platform roles used for RBAC. Business-level roles live in business_members.
const PLATFORM_ROLES = ['customer', 'partner'];
const BUSINESS_CATEGORIES = [
  'Restaurants', 'Cinemas', 'Cafes', 'Adventure',
  'Workshops', 'Nightlife', 'Weekend getaways',
];
const PASSWORD_RESET_TTL_SECONDS = 15 * 60;
const PASSWORD_RESET_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
const USER_FIELDS = 'id,full_name,email,city,created_at';
const CONSUME_PASSWORD_RESET_TOKEN = `
  local user_id = redis.call('GET', KEYS[1])
  if not user_id then
    return false
  end
  redis.call('DEL', KEYS[1])
  return user_id
`;

function isMissingAppRoleColumn(error) {
  return ['42703', 'PGRST204'].includes(error?.code)
    && /app_role/i.test(error.message || '');
}

async function queryUserWithRoleFallback(createQuery) {
  let result = await createQuery(true);
  if (!isMissingAppRoleColumn(result.error)) {
    return result;
  }

  result = await createQuery(false);
  if (result.error || !result.data) {
    return result;
  }

  return {
    ...result,
    data: { ...result.data, app_role: 'customer' },
  };
}

function passwordResetKey(token) {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  return `password-reset:${tokenHash}`;
}

function createPasswordResetUrl(token) {
  const configuredUrl = process.env.FRONTEND_URL;
  if (!configuredUrl) {
    throw new Error('FRONTEND_URL environment variable is not configured');
  }

  const frontendUrl = new URL(configuredUrl);
  const isLocalDevelopment = ['localhost', '127.0.0.1'].includes(frontendUrl.hostname);
  if ((frontendUrl.protocol !== 'https:' && !(isLocalDevelopment && frontendUrl.protocol === 'http:'))
    || frontendUrl.username || frontendUrl.password || frontendUrl.search || frontendUrl.hash) {
    throw new Error('FRONTEND_URL must be an HTTPS application URL or a local development URL');
  }

  const resetUrl = new URL('/reset-password', frontendUrl.origin);
  resetUrl.searchParams.set('token', token);
  return resetUrl.toString();
}

async function googleLogin(req, res) {
  const { access_token } = req.body || {}
  if (!access_token || typeof access_token !== 'string') {
    return res.status(400).json({ success: false, message: 'Google access token is required' })
  }

  try {
    const { data: authData, error: authError } = await supabase.auth.getUser(access_token)
    if (authError || !authData?.user) {
      return res.status(401).json({ success: false, message: 'Invalid or expired Google session' })
    }

    const googleUser = authData.user
    const email = googleUser.email
    const fullName = googleUser.user_metadata?.full_name || googleUser.user_metadata?.name || 'Google User'

    if (!email) {
      return res.status(400).json({ success: false, message: 'Google account does not provide an email address' })
    }

    let { data: existingUser, error: findError } = await queryUserWithRoleFallback((withRole) => {
      const fields = withRole ? `${USER_FIELDS},app_role` : USER_FIELDS
      return supabase.from('users').select(fields).eq('email', email).maybeSingle()
    })

    if (findError) throw findError

    let user
    if (!existingUser) {
      const insertPayload = {
        full_name: fullName,
        email,
        password_hash: null,
        city: 'New York',
        app_role: 'customer',
      }
      const { data: newUser, error: insertError } = await supabase
        .from('users')
        .insert(insertPayload)
        .select(`${USER_FIELDS},app_role`)
        .single()

      if (insertError) throw insertError
      user = newUser
    } else {
      user = existingUser
      if (!user.app_role) {
        user.app_role = 'customer'
      }
    }

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret) {
      return res.status(500).json({ success: false, message: 'Server configuration error: JWT secret missing' })
    }

    const token = jwt.sign(
      { userId: user.id, email: user.email, app_role: user.app_role || 'customer' },
      jwtSecret,
      { expiresIn: '7d' }
    )

    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        city: user.city,
        app_role: user.app_role || 'customer',
      },
    })
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || 'Internal server error during Google login' })
  }
}

const requestPasswordReset = async (req, res) => {
  const { email } = req.body || {};
  if (typeof email !== 'string' || email.trim().length > 254 || !emailPattern.test(email.trim())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required',
    });
  }

  try {
    const normalizedEmail = email.trim().toLowerCase();
    const { data: user, error } = await supabase
      .from('users')
      .select('id,email')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (user) {
      const token = randomBytes(32).toString('base64url');
      const key = passwordResetKey(token);
      const redis = await getRedisClient();
      await redis.set(key, String(user.id), { EX: PASSWORD_RESET_TTL_SECONDS });

      try {
        await sendPasswordResetEmail(user.email, createPasswordResetUrl(token));
      } catch (error) {
        await redis.del(key);
        throw error;
      }
    }

    return res.status(200).json({
      success: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (error) {
    console.error('Request password reset failed:', error.message);
    return res.status(503).json({
      success: false,
      message: 'Password reset is temporarily unavailable. Please try again later.',
    });
  }
};

const resetPassword = async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== 'string' || !PASSWORD_RESET_TOKEN_PATTERN.test(token)) {
    return res.status(400).json({
      success: false,
      message: 'The reset link is invalid or has expired. Request a new one to continue.',
    });
  }
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 8 characters and no more than 72 UTF-8 bytes',
    });
  }

  try {
    const redis = await getRedisClient();
    const userId = await redis.eval(CONSUME_PASSWORD_RESET_TOKEN, {
      keys: [passwordResetKey(token)],
      arguments: [],
    });

    if (typeof userId !== 'string' || !userId) {
      return res.status(400).json({
        success: false,
        message: 'The reset link is invalid or has expired. Request a new one to continue.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { data: user, error } = await supabase
      .from('users')
      .update({ password_hash: passwordHash })
      .eq('id', userId)
      .select('id')
      .maybeSingle();

    if (error) {
      throw error;
    }
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'The reset link is invalid or has expired. Request a new one to continue.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Your password has been reset. You can now log in.',
    });
  } catch (error) {
    console.error('Reset password failed:', error.message);
    return res.status(503).json({
      success: false,
      message: 'Password reset is temporarily unavailable. Please request a new link and try again.',
    });
  }
};

const getCurrentUser = async (req, res) =>{
  try{
    const { data: user, error } = await queryUserWithRoleFallback((includeRole) => supabase
      .from('users')
      .select(includeRole ? `${USER_FIELDS},app_role` : USER_FIELDS)
      .eq('id', req.authUserId)
      .maybeSingle());

    if(error){
      throw error;
    }

    if(!user){
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    return res.status(200).json({
      success: true,
      user
    });
  }
  catch(error){
    console.error("Get Current User Error ",error.message);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

const updateCurrentUser = async (req, res) =>{
  try{
    const body = req.body;
    if(!body || typeof body !== 'object' || Array.isArray(body)){
      return res.status(400).json({
        success: false,
        message: "Provide at least one profile field to update"
      });
    }

    const fields = Object.keys(body);
    if(fields.length === 0 || fields.some((field) => !['full_name', 'city'].includes(field))){
      return res.status(400).json({
        success: false,
        message: "Only full_name and city can be updated"
      });
    }

    const updates = {};
    for(const field of fields){
      const value = body[field];
      if(typeof value !== 'string' || !value.trim()){
        return res.status(400).json({
          success: false,
          message: `${field} must be a non-empty string`
        });
      }
      updates[field] = value.trim();
    }

    const { data: user, error } = await queryUserWithRoleFallback((includeRole) => supabase
      .from('users')
      .update(updates)
      .eq('id', req.authUserId)
      .select(includeRole ? `${USER_FIELDS},app_role` : USER_FIELDS)
      .maybeSingle());

    if(error){
      throw error;
    }

    if(!user){
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user
    });
  }
  catch(error){
    console.error("Update Current User Error ",error.message);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

const registerUser = async (req, res) =>{
  try{
    const body = req.body;
    if(!body || typeof body !== 'object' || Array.isArray(body)){
      return res.status(400).json({
        success: false,
        message: "A registration object is required"
      });
    }

    const { full_name, email, password, city, role, business_category } = body;

    // RBAC: the caller chooses the account type at signup. Only customer and
    // partner can self-register; admins are provisioned manually.
    const requestedRole = PLATFORM_ROLES.includes(role) ? role : 'customer';
    let requestedCategory = null;
    if (requestedRole === 'partner') {
      if (typeof business_category !== 'string' || !BUSINESS_CATEGORIES.includes(business_category)) {
        return res.status(400).json({
          success: false,
          message: `A partner account must choose a business category from: ${BUSINESS_CATEGORIES.join(', ')}.`,
        });
      }
      requestedCategory = business_category;
    }
    if(typeof full_name !== 'string' || !full_name.trim() || full_name.trim().length > 120){
      return res.status(400).json({
        success: false,
        message: "full_name must be a non-empty string of at most 120 characters"
      });
    }
    if(typeof city !== 'string' || !city.trim() || city.trim().length > 120){
      return res.status(400).json({
        success: false,
        message: "city must be a non-empty string of at most 120 characters"
      });
    }
    if(typeof email !== 'string' || email.trim().length > 254 || !emailPattern.test(email.trim())){
      return res.status(400).json({
        success: false,
        message: "A valid email address of at most 254 characters is required"
      });
    }
    if(typeof password !== 'string' || password.length < 8){
      return res.status(400).json({
        success: false,
        message: "Password must be a string of at least 8 characters"
      });
    }
    if(Buffer.byteLength(password, 'utf8') > 72){
      return res.status(400).json({
        success: false,
        message: "Password must not exceed 72 UTF-8 bytes"
      });
    }

    const passwordHash = await bcrypt.hash(password,12);
    const normalizedEmail = email.trim().toLowerCase();
    const insertFields = {
      full_name: full_name.trim(),
      email: normalizedEmail,
      password_hash: passwordHash,
      city: city.trim(),
    };
    if (requestedRole !== 'customer') {
      insertFields.app_role = requestedRole;
    }
    if (requestedCategory) {
      insertFields.business_category = requestedCategory;
    }

    const { data, error } = await queryUserWithRoleFallback((includeRole) => supabase.from('users').insert(insertFields)
    .select(includeRole ? `${USER_FIELDS},app_role` : USER_FIELDS)
    .single());

    if(error){
      if(error.code === "23505"){
        return res.status(400).json({
          success:false,
          message:"Email is already registered"
        }); 
      }
      throw error;
    }
    return res.status(201).json({
       success:true,
       message: requestedRole === 'partner'
         ? 'Partner account created successfully. Next: register your business.'
         : 'User registered successfully',
       user: data
    });
  }
  catch(error){
     console.error("Registeration Error ",error.message);

     return res.status(500).json({
      success:false,
      message: "Internal Server Error"
     });
  }
};

const loginUser = async (req, res) =>{
  try{
    const { email, password } = req.body || {};

    if(typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password){
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if(!jwtSecret){
      throw new Error("JWT_SECRET environment variable is not configured");
    }

    const { data: user, error } = await queryUserWithRoleFallback((includeRole) => supabase
      .from('users')
      .select(includeRole ? `${USER_FIELDS},password_hash,app_role` : `${USER_FIELDS},password_hash`)
      .eq('email', email.toLowerCase().trim())
      .maybeSingle());

    if(error){
      throw error;
    }

    if(!user || typeof user.password_hash !== 'string' || !(await bcrypt.compare(password, user.password_hash))){
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const token = jwt.sign(
      { sub: String(user.id) },
      jwtSecret,
      { expiresIn: '7d', algorithm: 'HS256' }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        city: user.city,
        created_at: user.created_at,
        app_role: user.app_role
      }
    });
  }
  catch(error){
    console.error("Login Error ",error.message);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
  requestPasswordReset,
  resetPassword,
  googleLogin,
};