const { User } = require("../model/dbmodel");
const bcrypt = require("bcrypt");
const config = require("../config/env");

const seedAdmin = async () => {
  try {
    const email = config.ADMIN.EMAIL;
    const existingAdmin = await User.findOne({ email });
    if (existingAdmin) {
      console.log(`Admin (${email}) already exists`);
      return existingAdmin;
    }

    const hashedPassword = await bcrypt.hash(config.ADMIN.PASSWORD, 10);
    const admin = await User.create({
      name: config.ADMIN.NAME,
      mobile: config.ADMIN.MOBILE,
      email: email,
      password: hashedPassword,
      role: "Admin",
      status: "Active"
    });
    console.log(`Admin (${email}) seeded successfully`);
    return admin;
  } catch (error) {
    console.error("Error occurred while seeding admin:", error.message);
  }
};

module.exports = seedAdmin;
