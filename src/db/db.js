const mongoose = require("mongoose");
const config = require("../config/env");

const connectDB = async (uri = config.MONGO_URI) => {
  try {
    await mongoose.connect(uri);
    console.log("MongoDB connected successfully to:", uri);
    return true;
  } catch (err) {
    console.error("Error connecting to MongoDB:", err.message);
    return false;
  }
};

module.exports = { connectDB };
