const { VisitDisease, Visit, Test } = require("../model/dbmodel");
const { successResponse, errorResponse } = require("../utils/response");

// Add diagnosis and prescription to a visit
const addDisease = async (req, res, next) => {
  try {
    const { visit: visitId, disease, prescription } = req.body;
    const targetVisitId = visitId || req.params.visitId;

    if (!targetVisitId || !disease || !prescription) {
      return errorResponse(
        res,
        400,
        "Please provide visit ID, disease name, and prescription"
      );
    }

    const visit = await Visit.findById(targetVisitId);
    if (!visit) {
      return errorResponse(res, 404, "Visit not found");
    }

    const record = await VisitDisease.create({
      visit: targetVisitId,
      disease: disease.trim(),
      prescription: prescription.trim(),
    });

    return successResponse(res, 201, "Disease and prescription recorded successfully", record);
  } catch (error) {
    next(error);
  }
};

// Get all diseases/prescriptions for a visit
const getDiseasesByVisit = async (req, res, next) => {
  try {
    const visitId = req.params.visitId || req.query.visit;
    if (!visitId) {
      return errorResponse(res, 400, "Visit ID is required");
    }

    const diseases = await VisitDisease.find({ visit: visitId }).sort({ createdAt: 1 });
    return successResponse(res, 200, "Prescriptions retrieved successfully", diseases);
  } catch (error) {
    next(error);
  }
};

// Update disease and prescription
const updateDisease = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { disease, prescription } = req.body;

    const record = await VisitDisease.findById(id);
    if (!record) {
      return errorResponse(res, 404, "Record not found");
    }

    if (disease) record.disease = disease.trim();
    if (prescription) record.prescription = prescription.trim();

    await record.save();
    return successResponse(res, 200, "Record updated successfully", record);
  } catch (error) {
    next(error);
  }
};

// Delete disease record and associated tests
const deleteDisease = async (req, res, next) => {
  try {
    const { id } = req.params;
    const record = await VisitDisease.findById(id);

    if (!record) {
      return errorResponse(res, 404, "Record not found");
    }

    await Promise.all([
      Test.deleteMany({ visitDisease: id }),
      VisitDisease.findByIdAndDelete(id),
    ]);

    return successResponse(res, 200, "Disease record and associated tests deleted successfully", { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  addDisease,
  getDiseasesByVisit,
  updateDisease,
  deleteDisease,
};
