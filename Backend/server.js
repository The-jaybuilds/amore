
const express = require("express");
const cors = require("cors");
require("dotenv").config();

// ==========================================
// 1. INITIALIZE EXPRESS
// ==========================================

const app = express();

// ==========================================
// 2. CORS CONFIGURATION
// ==========================================

const allowedOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)
  .map((configuredOrigin) => {
    let parsedOrigin;

    try {
      parsedOrigin = new URL(configuredOrigin);
    } catch {
      throw new Error("FRONTEND_URL must contain valid http(s) frontend URLs.");
    }

    if (!["http:", "https:"].includes(parsedOrigin.protocol)) {
      throw new Error("FRONTEND_URL must contain valid http(s) frontend URLs.");
    }

    return parsedOrigin.origin;
  });

console.log("=================================");
console.log("Allowed Frontend Origins:", allowedOrigins);
console.log("=================================");

if (allowedOrigins.length === 0) {
  console.warn(
    "WARNING: FRONTEND_URL is not configured. CORS is allowing all origins."
  );
}

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests without Origin headers (e.g. mobile apps, curl, Postman, server-to-server)
    if (!origin) {
      return callback(null, true);
    }

    // Always allow local development frontends (localhost:5173, localhost:3000, 127.0.0.1)
    if (
      origin.startsWith("http://localhost:") ||
      origin.startsWith("https://localhost:") ||
      origin.startsWith("http://127.0.0.1:") ||
      origin.startsWith("https://127.0.0.1:") ||
      allowedOrigins.length === 0 ||
      allowedOrigins.includes(origin)
    ) {
      return callback(null, true);
    }

    console.error("CORS BLOCKED:", origin);
    return callback(new Error(`CORS blocked origin: ${origin}`));
  },

  methods: [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS"
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "Accept"
  ],

  credentials: true,
  optionsSuccessStatus: 200
};

// Apply CORS before all API routes
app.use(cors(corsOptions));

// ==========================================
// 3. BODY PARSER
// ==========================================

app.use(express.json());

// ==========================================
// 4. DATABASE CONFIGURATION
// ==========================================

const supabase = require("./config/supabase");

// ==========================================
// 5. IMPORT API ROUTES
// ==========================================

const authRoutes = require("./routes/authRoutes");
const itineraryRoutes = require("./routes/itineraryRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const aiRoutes = require("./routes/aiRoutes");
const bookingRuleRoutes = require("./routes/bookingRuleRoutes");
const businessRoutes = require("./routes/businessRoutes");
const experienceRoutes = require("./routes/experienceRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const adminRoutes = require("./routes/adminRoutes");

// ==========================================
// 6. HEALTH CHECK ROUTES
// ==========================================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "backend is running"
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Amore backend is healthy",
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// 7. SUPABASE CONNECTION TEST
// ==========================================

app.get("/test-db", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("connection_test")
      .select("*");

    if (error) {
      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Supabase connection successful",
      data: data
    });

  } catch (err) {
    console.error("Database connection error:", err);

    res.status(500).json({
      success: false,
      message: err.message
    });
  }
});

// ==========================================
// 8. REGISTER API ROUTES
// ==========================================

app.use("/api/auth", authRoutes);

app.use("/api/itinerary", itineraryRoutes);

app.use("/api/favorites", favoriteRoutes);

app.use("/api/ai", aiRoutes);

app.use("/api/businesses", businessRoutes);

app.use("/api/experiences", experienceRoutes);

app.use("/api/bookings", bookingRoutes);

app.use("/api/booking-rules", bookingRuleRoutes);

app.use("/api/admin", adminRoutes);

// ==========================================
// 9. 404 HANDLER
// ==========================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`
  });
});

// ==========================================
// 10. GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error("Backend Error:", err.message);

  if (res.headersSent) {
    return next(err);
  }

  res.status(500).json({
    success: false,
    message: "Internal server error"
  });
});

// ==========================================
// 11. SERVER CONFIGURATION
// ==========================================

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, "0.0.0.0", () => {
  console.log("=================================");
  console.log("AMORE BACKEND STARTED");
  console.log(`Server running on port ${PORT}`);
  console.log("=================================");
});

// ==========================================
// 12. SERVER ERROR HANDLING
// ==========================================

server.on("error", (error) => {
  console.error("Server startup error:", error);
});

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled Promise Rejection:", reason);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);

  // An uncaught exception can leave Node.js
  // in an unsafe state. Exit so Render can restart.
  process.exit(1);
});
