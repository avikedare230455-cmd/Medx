const express = require("express");
const cors = require("cors");
const fileUpload = require("express-fileupload");
const fs = require("fs");
const path = require("path");
const config = require("./config/env");

// Routes
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const visitRoutes = require("./routes/visitRoutes");
const diseaseRoutes = require("./routes/diseaseRoutes");
const testRoutes = require("./routes/testRoutes");

// Middleware
const errorHandler = require("./middleware/errorHandler");
const { successResponse, errorResponse } = require("./utils/response");

const app = express();

const publicDir = path.join(__dirname, "../public");

// Global Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  fileUpload({
    createParentPath: true,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    abortOnLimit: true,
    responseOnLimit: "File size exceeds the 10MB limit",
  })
);

// Serve static uploaded files (test reports, docs)
app.use("/uploads", express.static(config.UPLOAD_DIR));

// Serve frontend static assets (CSS, JS, images)
app.use(express.static(publicDir, { index: false }));

// Root, Portal, and Health Endpoints
app.get("/", (req, res) => {
  const acceptsHtml = req.headers && req.headers.accept && req.headers.accept.includes("text/html");
  if (acceptsHtml && fs.existsSync(path.join(publicDir, "index.html"))) {
    return res.sendFile(path.join(publicDir, "index.html"));
  }
  return successResponse(res, 200, "Medx Clinic & Healthcare Management API is running", {
    version: "1.0.0",
    documentation: "/api/health",
    portal: "/portal",
    endpoints: {
      auth: "/api/auth",
      users: "/api/users",
      doctors: "/api/doctors",
      bookings: "/api/bookings",
      visits: "/api/visits",
      diseases: "/api/diseases",
      tests: "/api/tests",
    },
  });
});

app.get("/portal", (req, res) => {
  const indexPath = path.join(publicDir, "index.html");
  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  return res.redirect("/");
});

app.get("/health", (req, res) => {
  return successResponse(res, 200, "Server is healthy", {
    status: "UP",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/health", (req, res) => {
  return successResponse(res, 200, "Server is healthy", {
    status: "UP",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Mount API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/visits", visitRoutes);
app.use("/api/diseases", diseaseRoutes);
app.use("/api/tests", testRoutes);

// Handle 404 for undefined routes
app.use((req, res) => {
  return errorResponse(res, 404, `Cannot ${req.method} ${req.originalUrl} - Route not found`);
});

// Centralized Error Handling Middleware
app.use(errorHandler);

module.exports = app;
