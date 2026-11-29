const express = require("express");
const router = express.Router();
const testController = require("../controllers/testController");
const { authenticate, authorize } = require("../middleware/auth");

router.use(authenticate);

// View lab tests
router.get("/", testController.getAllTests);
router.get("/:id", testController.getTestById);

// Add or edit test records (Admin and Receptionist)
router.post(
  "/",
  authorize("Admin", "Receptionist"),
  testController.createTest
);

router.put(
  "/:id",
  authorize("Admin", "Receptionist"),
  testController.updateTest
);

router.delete(
  "/:id",
  authorize("Admin", "Receptionist"),
  testController.deleteTest
);

module.exports = router;
