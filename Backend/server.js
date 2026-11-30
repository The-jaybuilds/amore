const express = require("express");
const cors = require('cors');
require('dotenv').config();

// Allow the frontend origin(s) via env: FRONTEND_URL (comma-separated).
// Falls back to allowing all origins when unset, which is fine for local dev.
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = allowedOrigins.length
  ? {
      origin: allowedOrigins,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      credentials: false,
    }
  : {};

const supabase = require('./config/supabase');
const authRoutes = require('./routes/authRoutes');
const itineraryRoutes = require('./routes/itineraryRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const aiRoutes = require('./routes/aiRoutes');
const bookingRuleRoutes = require('./routes/bookingRuleRoutes');
const businessRoutes = require('./routes/businessRoutes');
const experienceRoutes = require('./routes/experienceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const adminRoutes = require('./routes/adminRoutes');
const app = express();

app.use(cors(corsOptions));
app.use(express.json());

app.use('/api/auth/',authRoutes);
app.use('/api/itinerary', itineraryRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/experiences', experienceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/booking-rules', bookingRuleRoutes);
app.use('/api/admin', adminRoutes);
app.get( '/',(req,res) =>{
  res.status(200).json({
    success: true,
    message: 'backend is running'
  });
});
app.get('/test-db', async (req,res)=>{
  try{
    const {data , error} = await supabase.from('connection_test').select('*');
    if(error){
      throw error;
    }
    res.status(200).json({
      success: true,
      message:'Supabase connection successful',
      data: data
    }); 
  }
  catch(err){
    res.status(500).json({
      success: false,
      message: err.message
    });
  }
});

const PORT = process.env.PORT || 5000;

// Log why the process would otherwise die, instead of crashing silently.
// Unhandled promise rejections terminate Node.js by default; log and keep serving.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
});

const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} is already in use. Another backend instance is probably already running. Stop it first or set a different PORT in .env instead of restarting repeatedly.`
    );
  } else {
    console.error("Server error:", error);
  }
});


