const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const { User } = require("../model/dbmodel");
const config = require("../config/env");
const { successResponse, errorResponse } = require("../utils/response");

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
      status: user.status,
    },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN }
  );
};

// Register a new user
const register = async (req, res, next) => {
  try {
    const { name, mobile, email, password, role } = req.body;

    if (!name || !mobile || !email || !password) {
      return errorResponse(res, 400, "Please provide all required fields: name, mobile, email, password");
    }

    // Determine allowed role
    let assignedRole = "Patient";
    if (role) {
      // Only Admin can assign Admin or Receptionist role
      if (["Admin", "Receptionist"].includes(role)) {
        if (!req.user || req.user.role !== "Admin") {
          return errorResponse(res, 403, "Only administrators can assign Admin or Receptionist roles");
        }
      }
      assignedRole = role;
    }

    // Check for existing user with email or mobile
    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return errorResponse(res, 409, "User with this email already exists");
    }

    const existingMobile = await User.findOne({ mobile });
    if (existingMobile) {
      return errorResponse(res, 409, "User with this mobile number already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      mobile,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: assignedRole,
      status: "Active",
    });

    const token = generateToken(user);
    return successResponse(
      res,
      201,
      "User registered successfully",
      { user, token }
    );
  } catch (error) {
    next(error);
  }
};

// User login
const login = async (req, res, next) => {
  try {
    const { email, mobile, identifier, password } = req.body;
    const loginIdentifier = identifier || email || mobile;

    if (!loginIdentifier || !password) {
      return errorResponse(res, 400, "Please provide email/mobile and password");
    }

    // Find by email or mobile
    const user = await User.findOne({
      $or: [
        { email: loginIdentifier.toString().toLowerCase() },
        { mobile: loginIdentifier.toString() },
      ],
    });

    if (!user) {
      return errorResponse(res, 401, "Invalid email/mobile or password");
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return errorResponse(res, 401, "Invalid email/mobile or password");
    }

    if (user.status === "Blocked") {
      return errorResponse(res, 403, "Your account has been blocked. Contact administrator.");
    }

    const token = generateToken(user);
    return successResponse(res, 200, "Login successful", {
      user,
      token,
    });
  } catch (error) {
    next(error);
  }
};

// Get current logged-in profile
const getProfile = async (req, res, next) => {
  try {
    return successResponse(res, 200, "Profile retrieved successfully", req.user);
  } catch (error) {
    next(error);
  }
};

// Update profile details
const updateProfile = async (req, res, next) => {
  try {
    const { name, mobile, email } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return errorResponse(res, 404, "User not found");
    }

    if (mobile && mobile !== user.mobile) {
      const existingMobile = await User.findOne({ mobile, _id: { $ne: user._id } });
      if (existingMobile) {
        return errorResponse(res, 409, "Mobile number already in use by another account");
      }
      user.mobile = mobile;
    }

    if (email && email.toLowerCase() !== user.email) {
      const existingEmail = await User.findOne({
        email: email.toLowerCase(),
        _id: { $ne: user._id },
      });
      if (existingEmail) {
        return errorResponse(res, 409, "Email address already in use by another account");
      }
      user.email = email.toLowerCase();
    }

    if (name) {
      user.name = name;
    }

    await user.save();
    return successResponse(res, 200, "Profile updated successfully", user);
  } catch (error) {
    next(error);
  }
};

// Change password
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return errorResponse(res, 400, "Please provide currentPassword and newPassword");
    }

    const user = await User.findById(req.user._id);
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return errorResponse(res, 400, "Current password does not match");
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return successResponse(res, 200, "Password changed successfully");
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
};
