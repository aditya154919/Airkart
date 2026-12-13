
const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch");
const cookieParser = require("cookie-parser");
const passport = require("passport");

require("dotenv").config();
require("./GoogleAuth/passport");

const { connect } = require("./config/databse");

const user = require("./routes/user");
const ticket = require("./routes/ticketRoutes");
const authRoute = require("./routes/authRoute");
const paymentRoutes = require("./routes/amount");

const app = express();

// ========================================
// 1. MIDDLEWARE
// ========================================

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(passport.initialize());

// ========================================
// 2. CORS CONFIGURATION
// ========================================

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

// ========================================
// 3. HEALTH CHECK
// ========================================

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    message: "Airkart backend is running",
  });
});

// ========================================
// 4. DATABASE AND APPLICATION ROUTES
// ========================================

app.use("/api/v1", user);
app.use("/api/payment", paymentRoutes);
app.use("/api/v1/auth", authRoute);
app.use("/api/ticket", ticket);

// ========================================
// 5. FLIGHT SEARCH
// ========================================

function getReturnDate(outbound_date, return_date) {
  if (return_date) return return_date;

  const date = new Date(outbound_date);
  date.setDate(date.getDate() + 7);

  return date.toISOString().split("T")[0];
}

app.get("/api/flights", async (req, res) => {
  try {
    const { from, to, outbound_date, return_date } = req.query;

    if (!from || !to || !outbound_date) {
      return res.status(400).json({
        error: "Missing required parameters",
      });
    }

    const finalReturnDate = getReturnDate(
      outbound_date,
      return_date
    );

    const API_KEY = process.env.SERPAPI_KEY;

    if (!API_KEY) {
      return res.status(500).json({
        error: "Missing SerpAPI key in environment",
      });
    }

    const params = new URLSearchParams({
      engine: "google_flights",
      departure_id: from,
      arrival_id: to,
      outbound_date,
      return_date: finalReturnDate,
      currency: "USD",
      hl: "en",
      api_key: API_KEY,
    });

    const url = `https://serpapi.com/search.json?${params.toString()}`;

    console.log("Fetching flight data from SerpAPI");

    const response = await fetch(url);

    if (!response.ok) {
      console.error("SerpAPI request failed:", response.status);

      return res.status(502).json({
        error: "Failed to fetch flights from SerpAPI",
      });
    }

    const data = await response.json();

    return res.json(data);

  } catch (error) {
    console.error("Flight search error:", error.message);

    return res.status(500).json({
      error: "Server error",
    });
  }
});

// ========================================
// 6. ROOT ROUTE
// ========================================

app.get("/", (req, res) => {
  res.send("Airkart API is working");
});

// ========================================
// 7. ERROR HANDLER
// ========================================

app.use((err, req, res, next) => {
  console.error("Application error:", err.message);

  res.status(err.status || 500).json({
    success: false,
    message: err.status && err.status < 500
      ? err.message
      : "Internal server error",
  });
});

// ========================================
// 8. START SERVER AFTER DATABASE CONNECTION
// ========================================

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connect();

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Airkart server running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Application startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
