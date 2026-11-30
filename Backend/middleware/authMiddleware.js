const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) =>{
  const authorization = req.get('authorization');
  const match = authorization && authorization.match(/^Bearer\s+(\S+)$/i);

  if(!match){
    return res.status(401).json({
      success: false,
      message: "Authentication token is required"
    });
  }

  const jwtSecret = process.env.JWT_SECRET;
  if(!jwtSecret){
    console.error("JWT_SECRET environment variable is not configured");
    return res.status(500).json({
      success: false,
      message: "Authentication is not configured"
    });
  }

  try{
    const payload = jwt.verify(match[1], jwtSecret, { algorithms: ['HS256'] });
    if(typeof payload === 'string' || typeof payload.sub !== 'string' || !payload.sub){
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token"
      });
    }

    req.authUserId = payload.sub;
    return next();
  }
  catch(error){
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token"
    });
  }
};

module.exports = authenticateToken;
