const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const { authenticate, authorize } = require("../middleware/auth");

// Routes accessible to Admin and Receptionist
router.get(
  "/",
  authenticate,
  authorize("Admin", "Receptionist"),
  userController.getAllUsers
);

router.get("/:id", authenticate, userController.getUserById);

// Admin-only management routes
router.patch(
  "/:id/status",
  authenticate,
  authorize("Admin"),
  userController.updateUserStatus
);

router.patch(
  "/:id/role",
  authenticate,
  authorize("Admin"),
  userController.updateUserRole
);

router.delete(
  "/:id",
  authenticate,
  authorize("Admin"),
  userController.deleteUser
);

module.exports = router;
