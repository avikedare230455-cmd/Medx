const { Visit, Booking, Doctor, VisitDisease, Test } = require("../model/dbmodel");
const { successResponse, errorResponse } = require("../utils/response");

// Record a new patient visit (Receptionist and Admin)
const createVisit = async (req, res, next) => {
  try {
    const { booking: bookingId, doctor: doctorId, name, mobile, date, time } = req.body;

    if (!bookingId) {
      return errorResponse(res, 400, "Booking ID is required");
    }

    const booking = await Booking.findById(bookingId).populate("patient doctor");
    if (!booking) {
      return errorResponse(res, 404, "Associated booking not found");
    }

    // Auto-fill from booking if not provided
    const patientName = name || booking.patient?.name;
    const patientMobile = mobile || booking.patient?.mobile;
    const assignedDoctor = doctorId || booking.doctor?._id;
    const visitDate = date ? new Date(date) : booking.date;
    const visitTime = time || booking.time;

    if (!patientName || !patientMobile || !assignedDoctor || !visitDate || !visitTime) {
      return errorResponse(
        res,
        400,
        "Please provide all required fields: name, mobile, doctor, date, time, and booking"
      );
    }

    // Verify doctor exists
    const doctorExists = await Doctor.findById(assignedDoctor);
    if (!doctorExists) {
      return errorResponse(res, 404, "Doctor not found");
    }

    const visit = await Visit.create({
      booking: bookingId,
      doctor: assignedDoctor,
      name: patientName,
      mobile: patientMobile,
      date: visitDate,
      time: visitTime,
    });

    // Mark the booking as "Visited"
    booking.status = "Visited";
    await booking.save();

    const populated = await Visit.findById(visit._id)
      .populate("doctor", "name mobile email sepecialization timings")
      .populate("booking");

    return successResponse(res, 201, "Patient visit recorded successfully", populated);
  } catch (error) {
    next(error);
  }
};

// Get all visits
const getAllVisits = async (req, res, next) => {
  try {
    const { doctor, booking, search, date, page = 1, limit = 10 } = req.query;
    const filter = {};

    // Patient can only see visits linked to their bookings
    if (req.user.role === "Patient") {
      const patientBookings = await Booking.find({ patient: req.user._id }).select("_id");
      const bookingIds = patientBookings.map((b) => b._id);
      filter.booking = { $in: bookingIds };
    } else {
      if (booking) filter.booking = booking;
    }

    if (doctor) filter.doctor = doctor;

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { mobile: { $regex: search, $options: "i" } },
      ];
    }

    if (date) {
      const d = new Date(date);
      if (!isNaN(d.getTime())) {
        const start = new Date(d);
        start.setHours(0, 0, 0, 0);
        const end = new Date(d);
        end.setHours(23, 59, 59, 999);
        filter.date = { $gte: start, $lte: end };
      }
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const [visits, total] = await Promise.all([
      Visit.find(filter)
        .populate("doctor", "name mobile email sepecialization timings")
        .populate({
          path: "booking",
          populate: { path: "patient", select: "name mobile email" },
        })
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Visit.countDocuments(filter),
    ]);

    return successResponse(res, 200, "Visits fetched successfully", visits, {
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit: limitNum,
    });
  } catch (error) {
    next(error);
  }
};

// Get visit by ID (including diagnosed diseases, prescriptions, and lab tests)
const getVisitById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const visit = await Visit.findById(id)
      .populate("doctor", "name mobile email sepecialization timings")
      .populate({
        path: "booking",
        populate: { path: "patient", select: "name mobile email" },
      });

    if (!visit) {
      return errorResponse(res, 404, "Visit not found");
    }

    // Patient access check
    if (
      req.user.role === "Patient" &&
      visit.booking?.patient?._id?.toString() !== req.user._id.toString()
    ) {
      return errorResponse(res, 403, "Access denied. Not your visit record.");
    }

    // Fetch associated diseases and tests
    const [diseases, tests] = await Promise.all([
      VisitDisease.find({ visit: id }),
      Test.find({ visit: id }).populate("visitDisease", "disease prescription"),
    ]);

    return successResponse(res, 200, "Visit details retrieved successfully", {
      visit,
      diseases,
      tests,
    });
  } catch (error) {
    next(error);
  }
};

// Update visit details
const updateVisit = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, mobile, date, time, doctor } = req.body;

    const visit = await Visit.findById(id);
    if (!visit) {
      return errorResponse(res, 404, "Visit not found");
    }

    if (name) visit.name = name;
    if (mobile) visit.mobile = mobile;
    if (time) visit.time = time;
    if (date) {
      const d = new Date(date);
      if (!isNaN(d.getTime())) visit.date = d;
    }
    if (doctor) {
      const doctorExists = await Doctor.findById(doctor);
      if (!doctorExists) return errorResponse(res, 404, "Doctor not found");
      visit.doctor = doctor;
    }

    await visit.save();
    const updated = await Visit.findById(visit._id).populate("doctor booking");

    return successResponse(res, 200, "Visit updated successfully", updated);
  } catch (error) {
    next(error);
  }
};

// Delete visit (Admin only)
const deleteVisit = async (req, res, next) => {
  try {
    const { id } = req.params;
    const visit = await Visit.findById(id);

    if (!visit) {
      return errorResponse(res, 404, "Visit not found");
    }

    // Clean up dependent diseases and tests
    await Promise.all([
      VisitDisease.deleteMany({ visit: id }),
      Test.deleteMany({ visit: id }),
      Visit.findByIdAndDelete(id),
    ]);

    return successResponse(res, 200, "Visit and associated medical records deleted successfully", { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createVisit,
  getAllVisits,
  getVisitById,
  updateVisit,
  deleteVisit,
};
