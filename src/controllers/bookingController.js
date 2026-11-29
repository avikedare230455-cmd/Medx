const { Booking, Doctor, User } = require("../model/dbmodel");
const { successResponse, errorResponse } = require("../utils/response");
const { sendBookingNotification } = require("../utils/mailer");

// Create a new booking
const createBooking = async (req, res, next) => {
  try {
    const { doctor: doctorId, date, time, patient: targetPatientId } = req.body;

    if (!doctorId || !date || !time) {
      return errorResponse(res, 400, "Please provide doctor, date, and time");
    }

    // Determine patient ID
    let patientId = req.user._id;
    if (["Admin", "Receptionist"].includes(req.user.role) && targetPatientId) {
      patientId = targetPatientId;
    }

    // Check if patient exists
    const patientUser = await User.findById(patientId);
    if (!patientUser) {
      return errorResponse(res, 404, "Patient user not found");
    }

    // Check if doctor exists
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return errorResponse(res, 404, "Doctor not found");
    }

    // Parse date
    const bookingDate = new Date(date);
    if (isNaN(bookingDate.getTime())) {
      return errorResponse(res, 400, "Invalid date format");
    }

    // Calculate start and end of day for the selected date
    const startOfDay = new Date(bookingDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(bookingDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Check for conflicting slot for this doctor
    const existingSlot = await Booking.findOne({
      doctor: doctorId,
      date: { $gte: startOfDay, $lte: endOfDay },
      time: time.trim(),
      status: { $in: ["Pending", "Confirmed"] },
    });

    if (existingSlot) {
      return errorResponse(
        res,
        409,
        `Doctor already has a booking scheduled for ${time} on this date. Please choose another time.`
      );
    }

    // Default status: Confirmed if booked by Receptionist/Admin, Pending if booked by Patient
    const initialStatus = ["Admin", "Receptionist"].includes(req.user.role)
      ? "Confirmed"
      : "Pending";

    const booking = await Booking.create({
      patient: patientId,
      doctor: doctorId,
      date: bookingDate,
      time: time.trim(),
      status: initialStatus,
    });

    const populated = await Booking.findById(booking._id)
      .populate("patient", "name mobile email")
      .populate("doctor", "name mobile email sepecialization timings");

    // Send email notification asynchronously
    sendBookingNotification(populated, "created").catch((e) =>
      console.error("Booking email notification error:", e.message)
    );

    return successResponse(res, 201, "Appointment booked successfully", populated);
  } catch (error) {
    next(error);
  }
};

// Get all bookings with filtering and pagination
const getAllBookings = async (req, res, next) => {
  try {
    const { doctor, patient, status, date, page = 1, limit = 10 } = req.query;
    const filter = {};

    // Patient can only view their own bookings
    if (req.user.role === "Patient") {
      filter.patient = req.user._id;
    } else {
      if (patient) filter.patient = patient;
    }

    if (doctor) filter.doctor = doctor;
    if (status) filter.status = status;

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

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate("patient", "name mobile email role")
        .populate("doctor", "name mobile email sepecialization timings")
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Booking.countDocuments(filter),
    ]);

    return successResponse(res, 200, "Bookings fetched successfully", bookings, {
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit: limitNum,
    });
  } catch (error) {
    next(error);
  }
};

// Get single booking by ID
const getBookingById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await Booking.findById(id)
      .populate("patient", "name mobile email role")
      .populate("doctor", "name mobile email sepecialization timings");

    if (!booking) {
      return errorResponse(res, 404, "Booking not found");
    }

    if (
      req.user.role === "Patient" &&
      booking.patient._id.toString() !== req.user._id.toString()
    ) {
      return errorResponse(res, 403, "Access denied. You can only view your own booking.");
    }

    return successResponse(res, 200, "Booking retrieved successfully", booking);
  } catch (error) {
    next(error);
  }
};

// Update booking status
const updateBookingStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["Pending", "Confirmed", "Cancelled", "Visited"].includes(status)) {
      return errorResponse(
        res,
        400,
        "Invalid status. Allowed values: Pending, Confirmed, Cancelled, Visited"
      );
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return errorResponse(res, 404, "Booking not found");
    }

    // Role-based status transition validation
    if (req.user.role === "Patient") {
      if (booking.patient.toString() !== req.user._id.toString()) {
        return errorResponse(res, 403, "Access denied. Not your booking.");
      }
      if (status !== "Cancelled") {
        return errorResponse(
          res,
          403,
          "Patients can only cancel their own appointments."
        );
      }
      if (booking.status === "Visited") {
        return errorResponse(res, 400, "Cannot cancel an appointment that has already been visited.");
      }
    }

    booking.status = status;
    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate("patient", "name mobile email")
      .populate("doctor", "name mobile email sepecialization timings");

    sendBookingNotification(populated, `status updated to ${status}`).catch((e) =>
      console.error("Booking email notification error:", e.message)
    );

    return successResponse(res, 200, `Booking status updated to ${status}`, populated);
  } catch (error) {
    next(error);
  }
};

// Reschedule booking
const rescheduleBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { date, time } = req.body;

    if (!date || !time) {
      return errorResponse(res, 400, "Please provide new date and time");
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return errorResponse(res, 404, "Booking not found");
    }

    if (
      req.user.role === "Patient" &&
      booking.patient.toString() !== req.user._id.toString()
    ) {
      return errorResponse(res, 403, "Access denied.");
    }

    if (booking.status === "Cancelled" || booking.status === "Visited") {
      return errorResponse(
        res,
        400,
        `Cannot reschedule an appointment that is already ${booking.status}. Please book a new appointment.`
      );
    }

    const newDate = new Date(date);
    if (isNaN(newDate.getTime())) {
      return errorResponse(res, 400, "Invalid date format");
    }

    const startOfDay = new Date(newDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(newDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Conflict check
    const conflict = await Booking.findOne({
      _id: { $ne: booking._id },
      doctor: booking.doctor,
      date: { $gte: startOfDay, $lte: endOfDay },
      time: time.trim(),
      status: { $in: ["Pending", "Confirmed"] },
    });

    if (conflict) {
      return errorResponse(
        res,
        409,
        `Doctor is already booked at ${time} on that date. Please select another slot.`
      );
    }

    booking.date = newDate;
    booking.time = time.trim();
    if (req.user.role === "Patient") {
      booking.status = "Pending";
    }
    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate("patient", "name mobile email")
      .populate("doctor", "name mobile email sepecialization timings");

    sendBookingNotification(populated, "rescheduled").catch((e) =>
      console.error("Booking email notification error:", e.message)
    );

    return successResponse(res, 200, "Booking rescheduled successfully", populated);
  } catch (error) {
    next(error);
  }
};

// Delete booking (Admin only)
const deleteBooking = async (req, res, next) => {
  try {
    const { id } = req.params;
    const booking = await Booking.findByIdAndDelete(id);

    if (!booking) {
      return errorResponse(res, 404, "Booking not found");
    }

    return successResponse(res, 200, "Booking deleted successfully", { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBooking,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  rescheduleBooking,
  deleteBooking,
};
