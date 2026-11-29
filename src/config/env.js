const fs = require("fs");
const path = require("path");

const envPath = path.resolve(__dirname, "../../.env");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(envPath);
  } catch (err) {
    console.warn("Could not load .env file:", err.message);
  }
}

const config = {
  PORT: process.env.PORT || 3000,
  MONGO_URI: process.env.MONGO_URI || "mongodb://localhost:27017/Medx",
  JWT_SECRET: process.env.JWT_SECRET || "medx_super_secret_jwt_key_2026",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "24h",
  ADMIN: {
    NAME: process.env.ADMIN_NAME || "Avi Kedare",
    EMAIL: process.env.ADMIN_EMAIL || "admin@example.com",
    PASSWORD: process.env.ADMIN_PASSWORD || "admin123",
    MOBILE: process.env.ADMIN_MOBILE || "1234567890",
  },
  EMAIL: {
    HOST: process.env.EMAIL_HOST || "smtp.gmail.com",
    PORT: process.env.EMAIL_PORT || 587,
    USER: process.env.EMAIL_USER || "",
    PASS: process.env.EMAIL_PASS || "",
    FROM: process.env.EMAIL_FROM || "no-reply@medx.com",
  },
  UPLOAD_DIR: path.resolve(__dirname, "../../uploads"),
};

module.exports = config;
