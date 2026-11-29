const express = require("express");
const app = express();
const connectDB = require("./src/db/db");
const seedAdmin = require("./src/db/adminseeder");

app.use(express.json());
app.listen(3000, async () => {
  await connectDB.connectDB();
  await seedAdmin();
  console.log("Server is running on port 3000");
});