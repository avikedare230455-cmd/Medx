const express = require("express");
const router = express.Router();
const doctorController = require("../controllers/doctorController");
const { authenticate, authorize } = require("../middleware/auth");

// Public/authenticated view routes
router.get("/", authenticate, doctorController.getAllDoctors);
router.get("/:id", authenticate, doctorController.getDoctorById);

// Admin-only management routes
router.post(
  "/",
  authenticate,
  authorize("Admin"),
  doctorController.createDoctor
);

router.put(
  "/:id",
  authenticate,
  authorize("Admin"),
  doctorController.updateDoctor
);

router.delete(
  "/:id",
  authenticate,
  authorize("Admin"),
  doctorController.deleteDoctor
);

module.exports = router;
