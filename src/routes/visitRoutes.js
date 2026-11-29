const express = require("express");
const router = express.Router();
const visitController = require("../controllers/visitController");
const diseaseController = require("../controllers/diseaseController");
const { authenticate, authorize } = require("../middleware/auth");

router.use(authenticate);

// Visits list and detail
router.get("/", visitController.getAllVisits);
router.get("/:id", visitController.getVisitById);

// Record a new visit (Receptionist and Admin)
router.post(
  "/",
  authorize("Admin", "Receptionist"),
  visitController.createVisit
);

router.put(
  "/:id",
  authorize("Admin", "Receptionist"),
  visitController.updateVisit
);

// Delete visit (Admin only)
router.delete("/:id", authorize("Admin"), visitController.deleteVisit);

// Sub-routes for diseases under a visit
router.post(
  "/:visitId/diseases",
  authorize("Admin", "Receptionist"),
  diseaseController.addDisease
);
router.get("/:visitId/diseases", diseaseController.getDiseasesByVisit);

module.exports = router;
