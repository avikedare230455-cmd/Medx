const path = require("path");
const fs = require("fs");
const { Test, Visit, VisitDisease, Booking } = require("../model/dbmodel");
const config = require("../config/env");
const { successResponse, errorResponse } = require("../utils/response");

const reportsDir = path.join(config.UPLOAD_DIR, "reports");
if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

// Add lab test and upload report
const createTest = async (req, res, next) => {
  try {
    const { visit: visitId, visitDisease: visitDiseaseId, testName, testDate, report: bodyReport } = req.body;

    if (!visitDiseaseId || !testName || !testDate) {
      return errorResponse(
        res,
        400,
        "Please provide visitDisease, testName, and testDate"
      );
    }

    // Verify visitDisease exists
    const diseaseRecord = await VisitDisease.findById(visitDiseaseId);
    if (!diseaseRecord) {
      return errorResponse(res, 404, "Associated disease record not found");
    }

    const resolvedVisitId = visitId || diseaseRecord.visit;
    const visit = await Visit.findById(resolvedVisitId);
    if (!visit) {
      return errorResponse(res, 404, "Associated visit not found");
    }

    let reportPath = bodyReport || "";

    // Check if file is uploaded
    if (req.files && (req.files.report || req.files.file)) {
      const file = req.files.report || req.files.file;
      const ext = path.extname(file.name) || ".pdf";
      const uniqueName = `report-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
      const destination = path.join(reportsDir, uniqueName);

      await file.mv(destination);
      reportPath = `/uploads/reports/${uniqueName}`;
    }

    if (!reportPath) {
      return errorResponse(
        res,
        400,
        "Please upload a report file (PDF, image, etc.) or provide a report text/URL"
      );
    }

    const parsedDate = new Date(testDate);
    if (isNaN(parsedDate.getTime())) {
      return errorResponse(res, 400, "Invalid test date format");
    }

    const test = await Test.create({
      visit: resolvedVisitId,
      visitDisease: visitDiseaseId,
      testName: testName.trim(),
      testDate: parsedDate,
      report: reportPath,
    });

    const populated = await Test.findById(test._id)
      .populate("visit")
      .populate("visitDisease");

    return successResponse(res, 201, "Lab test recorded successfully", populated);
  } catch (error) {
    next(error);
  }
};

// Get all tests with filtering
const getAllTests = async (req, res, next) => {
  try {
    const { visit, visitDisease, search, page = 1, limit = 10 } = req.query;
    const filter = {};

    // Patient access check: only their own tests
    if (req.user.role === "Patient") {
      const patientBookings = await Booking.find({ patient: req.user._id }).select("_id");
      const bookingIds = patientBookings.map((b) => b._id);
      const patientVisits = await Visit.find({ booking: { $in: bookingIds } }).select("_id");
      const visitIds = patientVisits.map((v) => v._id);
      filter.visit = { $in: visitIds };
    } else {
      if (visit) filter.visit = visit;
    }

    if (visitDisease) filter.visitDisease = visitDisease;

    if (search) {
      filter.testName = { $regex: search, $options: "i" };
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const [tests, total] = await Promise.all([
      Test.find(filter)
        .populate("visit")
        .populate("visitDisease")
        .sort({ testDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Test.countDocuments(filter),
    ]);

    return successResponse(res, 200, "Tests fetched successfully", tests, {
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      limit: limitNum,
    });
  } catch (error) {
    next(error);
  }
};

// Get test by ID
const getTestById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const test = await Test.findById(id)
      .populate("visit")
      .populate("visitDisease");

    if (!test) {
      return errorResponse(res, 404, "Test not found");
    }

    // Patient access check
    if (req.user.role === "Patient") {
      const visit = await Visit.findById(test.visit);
      if (visit) {
        const booking = await Booking.findById(visit.booking);
        if (booking && booking.patient.toString() !== req.user._id.toString()) {
          return errorResponse(res, 403, "Access denied");
        }
      }
    }

    return successResponse(res, 200, "Test retrieved successfully", test);
  } catch (error) {
    next(error);
  }
};

// Update test details or replace report
const updateTest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { testName, testDate, report: bodyReport } = req.body;

    const test = await Test.findById(id);
    if (!test) {
      return errorResponse(res, 404, "Test not found");
    }

    if (testName) test.testName = testName.trim();
    if (testDate) {
      const d = new Date(testDate);
      if (!isNaN(d.getTime())) test.testDate = d;
    }

    if (bodyReport) {
      test.report = bodyReport;
    }

    // Check if new file is uploaded
    if (req.files && (req.files.report || req.files.file)) {
      const file = req.files.report || req.files.file;
      const ext = path.extname(file.name) || ".pdf";
      const uniqueName = `report-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
      const destination = path.join(reportsDir, uniqueName);

      // Remove old file if it was a local file in reportsDir
      if (test.report && test.report.startsWith("/uploads/reports/")) {
        const oldFile = path.join(config.UPLOAD_DIR, test.report.replace("/uploads/", ""));
        if (fs.existsSync(oldFile)) {
          fs.unlinkSync(oldFile);
        }
      }

      await file.mv(destination);
      test.report = `/uploads/reports/${uniqueName}`;
    }

    await test.save();
    const updated = await Test.findById(test._id)
      .populate("visit")
      .populate("visitDisease");

    return successResponse(res, 200, "Test updated successfully", updated);
  } catch (error) {
    next(error);
  }
};

// Delete test
const deleteTest = async (req, res, next) => {
  try {
    const { id } = req.params;
    const test = await Test.findById(id);

    if (!test) {
      return errorResponse(res, 404, "Test not found");
    }

    // Remove local file if present
    if (test.report && test.report.startsWith("/uploads/reports/")) {
      const localFile = path.join(config.UPLOAD_DIR, test.report.replace("/uploads/", ""));
      if (fs.existsSync(localFile)) {
        try {
          fs.unlinkSync(localFile);
        } catch (e) {
          console.warn("Could not delete test report file:", e.message);
        }
      }
    }

    await Test.findByIdAndDelete(id);
    return successResponse(res, 200, "Test deleted successfully", { id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createTest,
  getAllTests,
  getTestById,
  updateTest,
  deleteTest,
};
