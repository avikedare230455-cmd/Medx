const app = require("./src/app");
const config = require("./src/config/env");
const { connectDB } = require("./src/db/db");
const seedAdmin = require("./src/db/adminseeder");

const startServer = async () => {
  try {
    const isConnected = await connectDB();
    if (isConnected) {
      await seedAdmin();
    } else {
      console.warn("MongoDB connection could not be established on startup. Running in degraded mode.");
    }

    const server = app.listen(config.PORT, () => {
      console.log(`Medx Server is running on port ${config.PORT}`);
      console.log(`API root: http://localhost:${config.PORT}/`);
      console.log(`Health check: http://localhost:${config.PORT}/health`);
    });

    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Shutting down gracefully...`);
      server.close(() => {
        console.log("HTTP server closed.");
        process.exit(0);
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to start Medx server:", error);
    process.exit(1);
  }
};

startServer();
