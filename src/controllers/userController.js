const { User } = require("../model/dbmodel");
const { successResponse, errorResponse } = require("../utils/response");

// Get all users with filtering and pagination
const getAllUsers = async (req, res, next) => {
  try {
    const { role, status, search, page = 1, limit = 10 } = req.query;
    const filter = {};

    // Receptionist can only view Patients
    if (req.user.role === "Receptionist") {
      filter.role = "Patient";
    } else if (role) {
      filter.role = role;
    }

    if (status) {
      filter.status = status;
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { mobile: { $regex: search, $options: "i" } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      User.countDocuments(filter),
    ]);

    return successResponse(
      res,
      200,
      "Users fetched successfully",
      users,
      {
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
        limit: limitNum,
      }
    );
  } catch (error) {
    next(error);
  }
};

// Get single user by ID
const getUserById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Patients can only view their own profile via this route
    if (req.user.role === "Patient" && req.user._id.toString() !== id) {
      return errorResponse(res, 403, "Access denied. You can only view your own user details.");
    }

    const user = await User.findById(id);
    if (!user) {
      return errorResponse(res, 404, "User not found");
    }

    // Receptionist cannot view Admin details
    if (req.user.role === "Receptionist" && user.role === "Admin") {
      return errorResponse(res, 403, "Access denied");
    }

    return successResponse(res, 200, "User retrieved successfully", user);
  } catch (error) {
    next(error);
  }
};

// Update user status (Admin only)
const updateUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["Active", "Inactive", "Blocked"].includes(status)) {
      return errorResponse(res, 400, "Invalid status. Allowed values: Active, Inactive, Blocked");
    }

    const user = await User.findById(id);
    if (!user) {
      return errorResponse(res, 404, "User not found");
    }

    // Prevent blocking oneself
    if (user._id.toString() === req.user._id.toString() && status === "Blocked") {
      return errorResponse(res, 400, "You cannot block your own admin account");
    }

    user.status = status;
    await user.save();

    return successResponse(res, 200, `User status updated to ${status}`, user);
  } catch (error) {
    next(error);
  }
};

// Update user role (Admin only)
const updateUserRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    if (!["Admin", "Receptionist", "Patient"].includes(role)) {
      return errorResponse(res, 400, "Invalid role. Allowed values: Admin, Receptionist, Patient");
    }

    const user = await User.findById(id);
    if (!user) {
      return errorResponse(res, 404, "User not found");
    }

    // Prevent demoting oneself
    if (user._id.toString() === req.user._id.toString() && role !== "Admin") {
      return errorResponse(res, 400, "You cannot demote your own admin account");
    }

    user.role = role;
    await user.save();

    return successResponse(res, 200, `User role updated to ${role}`, user);
  } catch (error) {
    next(error);
  }
};

// Delete user (Admin only)
const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (id === req.user._id.toString()) {
      return errorResponse(res, 400, "You cannot delete your own account");
    }

    const user = await User.findByIdAndDelete(id);
    if (!user) {
      return errorResponse(res, 404, "User not found");
    }

    return successResponse(res, 200, "User deleted successfully", { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
  deleteUser,
};
