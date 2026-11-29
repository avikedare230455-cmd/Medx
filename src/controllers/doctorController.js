const { Doctor, Booking } = require("../model/dbmodel");
const { successResponse, errorResponse } = require("../utils/response");

// Add a new doctor (Admin only)
const createDoctor = async (req, res, next) => {
  try {
    const { name, mobile, email, specialization, sepecialization, timings } = req.body;
    const spec = specialization || sepecialization;

    if (!name || !mobile || !email || !spec || !timings) {
      return errorResponse(
        res,
        400,
        "Please provide all required fields: name, mobile, email, specialization, timings"
      );
    }

    const existingMobile = await Doctor.findOne({ mobile });
    if (existingMobile) {
      return errorResponse(res, 409, "A doctor with this mobile number already exists");
    }

    const existingEmail = await Doctor.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return errorResponse(res, 409, "A doctor with this email already exists");
    }

    const doctor = await Doctor.create({
      name,
      mobile,
      email: email.toLowerCase(),
      sepecialization: spec,
      timings,
    });

    return successResponse(res, 201, "Doctor created successfully", doctor);
  } catch (error) {
    next(error);
  }
};

// Get all doctors with filtering and pagination
const getAllDoctors = async (req, res, next) => {
  try {
    const { specialization, search, page = 1, limit = 10 } = req.query;
    const filter = {};

    if (specialization) {
      filter.sepecialization = { $regex: specialization, $options: "i" };
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { sepecialization: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const [doctors, total] = await Promise.all([
      Doctor.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Doctor.countDocuments(filter),
    ]);

    return successResponse(
      res,
      200,
      "Doctors fetched successfully",
      doctors,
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

// Get doctor by ID with optional appointment stats
const getDoctorById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const doctor = await Doctor.findById(id);

    if (!doctor) {
      return errorResponse(res, 404, "Doctor not found");
    }

    const upcomingBookingsCount = await Booking.countDocuments({
      doctor: id,
      status: { $in: ["Pending", "Confirmed"] },
    });

    return successResponse(res, 200, "Doctor retrieved successfully", {
      doctor,
      stats: {
        upcomingBookings: upcomingBookingsCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Update doctor (Admin only)
const updateDoctor = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, mobile, email, specialization, sepecialization, timings } = req.body;
    const spec = specialization || sepecialization;

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return errorResponse(res, 404, "Doctor not found");
    }

    if (mobile && mobile !== doctor.mobile) {
      const existingMobile = await Doctor.findOne({ mobile, _id: { $ne: id } });
      if (existingMobile) {
        return errorResponse(res, 409, "Mobile number already in use by another doctor");
      }
      doctor.mobile = mobile;
    }

    if (email && email.toLowerCase() !== doctor.email) {
      const existingEmail = await Doctor.findOne({
        email: email.toLowerCase(),
        _id: { $ne: id },
      });
      if (existingEmail) {
        return errorResponse(res, 409, "Email address already in use by another doctor");
      }
      doctor.email = email.toLowerCase();
    }

    if (name) doctor.name = name;
    if (spec) doctor.sepecialization = spec;
    if (timings) doctor.timings = timings;

    await doctor.save();
    return successResponse(res, 200, "Doctor updated successfully", doctor);
  } catch (error) {
    next(error);
  }
};

// Delete doctor (Admin only)
const deleteDoctor = async (req, res, next) => {
  try {
    const { id } = req.params;

    const doctor = await Doctor.findById(id);
    if (!doctor) {
      return errorResponse(res, 404, "Doctor not found");
    }

    // Check for active bookings
    const activeBookings = await Booking.countDocuments({
      doctor: id,
      status: { $in: ["Pending", "Confirmed"] },
    });

    if (activeBookings > 0) {
      return errorResponse(
        res,
        400,
        `Cannot delete doctor with ${activeBookings} active booking(s). Please cancel or reassign them first.`
      );
    }

    await Doctor.findByIdAndDelete(id);
    return successResponse(res, 200, "Doctor deleted successfully", { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createDoctor,
  getAllDoctors,
  getDoctorById,
  updateDoctor,
  deleteDoctor,
};
