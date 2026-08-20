require("dotenv").config();

const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

const productsRouter = require("./routes/products");
const servicesRouter = require("./routes/services");
const contentRouter = require("./routes/content");
const authRouter = require("./routes/auth");
const ordersRouter = require("./routes/orders");
const bookingsRouter = require("./routes/bookings");
const adminRouter = require("./routes/admin");

const app = express();

// Deploy hosts (Render, Railway, etc.) put the app behind a reverse proxy.
// Without this, Express sees every request as coming from the proxy's IP
// instead of the real visitor's — breaking IP-based rate limiting (every
// visitor would share one limit) and any code that trusts req.ip. Safe to
// leave on locally too; there's no proxy in front of it in dev.
app.set("trust proxy", 1);

// Only the site's own front end(s) are allowed to call this API from a
// browser. FRONTEND_URL can be one origin or a comma-separated list (e.g.
// "http://localhost:8000,https://susanagorjao.com") so local dev and the
// live deployed site both work without editing this back and forth.
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:8000")
  .split(",")
  .map((s) => s.trim());

app.use(
  cors({
    origin: allowedOrigins,
  })
);

app.use(express.json());

// Basic abuse protection: no single IP can hammer the API. Individual
// sensitive routes (login, checkout, booking, contact) will layer on
// stricter limits later.
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/products", productsRouter);
app.use("/api/services", servicesRouter);
app.use("/api/content", contentRouter);
app.use("/api/auth", authRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/admin", adminRouter);

// 404 for anything that didn't match a route above.
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Catch-all error handler — every asyncHandler-wrapped route funnels
// unexpected errors here instead of crashing the server or hanging.
app.use((err, req, res, next) => {
  if (err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our end." });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Atelier Noir API running at http://localhost:${PORT}`);
});
