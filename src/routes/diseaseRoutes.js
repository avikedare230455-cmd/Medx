const express = require("express");
const router = express.Router();
const diseaseController = require("../controllers/diseaseController");
const { authenticate, authorize } = require("../middleware/auth");

router.use(authenticate);

// Direct CRUD for disease records
router.post(
  "/",
  authorize("Admin", "Receptionist"),
  diseaseController.addDisease
);

router.put(
  "/:id",
  authorize("Admin", "Receptionist"),
  diseaseController.updateDisease
);

router.delete(
  "/:id",
  authorize("Admin", "Receptionist"),
  diseaseController.deleteDisease
);

module.exports = router;
