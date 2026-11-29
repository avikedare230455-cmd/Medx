const {User} = require("../model/dbmodel");
const bcrypt = require("bcrypt");

const seedAdmin = async () => {
    try{
        const email = "admin@example.com";
        const existingAdmin = await User.findOne({ email });
        if (existingAdmin) {
            console.log("Admin already exists");
            return;
        }
        await User.create({
            name: "Avi",
            mobile: "1234567890",
            email: "admin@example.com",
            password: await bcrypt.hash("admin123", 10),
            role: "Admin",
            satus: "Active"
        });
    } catch (error) {
        console.error("Error occurred while seeding admin:", error);    
    }
}

module.exports =seedAdmin;