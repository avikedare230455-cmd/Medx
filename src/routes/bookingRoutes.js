const express = require("express");
const router = express.Router();
const bookingController = require("../controllers/bookingController");
const { authenticate, authorize } = require("../middleware/auth");

// All booking routes require authentication
router.use(authenticate);

// List and create bookings
router.get("/", bookingController.getAllBookings);
router.post("/", bookingController.createBooking);

// Individual booking operations
router.get("/:id", bookingController.getBookingById);
router.patch("/:id/status", bookingController.updateBookingStatus);
router.patch("/:id/reschedule", bookingController.rescheduleBooking);

// Admin only: delete booking
router.delete("/:id", authorize("Admin"), bookingController.deleteBooking);

module.exports = router;
