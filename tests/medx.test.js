const test = require("node:test");
const assert = require("node:assert");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const config = require("../src/config/env");
const { successResponse, errorResponse } = require("../src/utils/response");
const errorHandler = require("../src/middleware/errorHandler");
const { authenticate, authorize } = require("../src/middleware/auth");
const {
  User,
  Doctor,
  Booking,
  Visit,
  VisitDisease,
  Test: TestModel,
} = require("../src/model/dbmodel");
const authController = require("../src/controllers/authController");
const userController = require("../src/controllers/userController");
const doctorController = require("../src/controllers/doctorController");
const bookingController = require("../src/controllers/bookingController");
const visitController = require("../src/controllers/visitController");
const diseaseController = require("../src/controllers/diseaseController");
const testController = require("../src/controllers/testController");
const { sendBookingNotification } = require("../src/utils/mailer");
const app = require("../src/app");

// Helper to create mock Express response object
const createMockRes = (onEnd) => {
  const res = {
    statusCode: 200,
    headers: {},
    jsonData: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.jsonData = data;
      if (typeof onEnd === "function") onEnd(this);
      return this;
    },
    send(data) {
      this.body = data;
      if (typeof onEnd === "function") onEnd(this);
      return this;
    },
    end(data) {
      this.body = data;
      if (typeof onEnd === "function") onEnd(this);
      return this;
    },
    sendFile(filePath) {
      this.filePath = filePath;
      if (typeof onEnd === "function") onEnd(this);
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    getHeader(name) {
      return this.headers[name];
    },
  };
  return res;
};

// 1. Config & Environment Tests
test("Config: Default values should be properly configured", () => {
  assert.ok(config.PORT);
  assert.ok(config.MONGO_URI);
  assert.ok(config.JWT_SECRET);
  assert.strictEqual(config.ADMIN.EMAIL, "admin@example.com");
  assert.strictEqual(config.ADMIN.PASSWORD, "admin123");
  assert.ok(config.UPLOAD_DIR);
});

// 2. Response Utility Tests
test("Response Utils: successResponse should format payload correctly", () => {
  const res = createMockRes();
  successResponse(res, 201, "Created successfully", { id: 123 }, { page: 1 });

  assert.strictEqual(res.statusCode, 201);
  assert.strictEqual(res.jsonData.success, true);
  assert.strictEqual(res.jsonData.message, "Created successfully");
  assert.deepStrictEqual(res.jsonData.data, { id: 123 });
  assert.deepStrictEqual(res.jsonData.meta, { page: 1 });
});

test("Response Utils: errorResponse should format error payload correctly", () => {
  const res = createMockRes();
  errorResponse(res, 400, "Validation failed", ["Name required", "Email required"]);

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.strictEqual(res.jsonData.message, "Validation failed");
  assert.deepStrictEqual(res.jsonData.errors, ["Name required", "Email required"]);
});

// 3. Error Handler Middleware Tests
test("ErrorHandler: should properly catch Mongoose ValidationError", () => {
  const res = createMockRes();
  const mockErr = {
    name: "ValidationError",
    errors: {
      name: { message: "Name is required" },
      email: { message: "Email is required" },
    },
  };

  const origError = console.error;
  console.error = () => {};
  try {
    errorHandler(mockErr, {}, res, () => {});
  } finally {
    console.error = origError;
  }

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.errors.includes("Name is required"));
  assert.ok(res.jsonData.errors.includes("Email is required"));
});

test("ErrorHandler: should properly format MongoDB duplicate key error (code 11000)", () => {
  const res = createMockRes();
  const mockErr = {
    code: 11000,
    keyValue: { email: "test@example.com" },
  };

  const origError = console.error;
  console.error = () => {};
  try {
    errorHandler(mockErr, {}, res, () => {});
  } finally {
    console.error = origError;
  }

  assert.strictEqual(res.statusCode, 409);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("Duplicate entry"));
  assert.ok(res.jsonData.message.includes("email"));
});

test("ErrorHandler: should properly format CastError for invalid ObjectId", () => {
  const res = createMockRes();
  const mockErr = {
    name: "CastError",
    kind: "ObjectId",
    path: "doctorId",
  };

  const origError = console.error;
  console.error = () => {};
  try {
    errorHandler(mockErr, {}, res, () => {});
  } finally {
    console.error = origError;
  }

  assert.strictEqual(res.statusCode, 400);
  assert.ok(res.jsonData.message.includes("Invalid ID format"));
});

// 4. Role Authorization & Authentication Middleware Tests
test("Authorize: should allow authorized roles and reject unauthorized roles", () => {
  const adminMiddleware = authorize("Admin");
  const nextCalls = [];
  const nextFn = () => nextCalls.push(true);

  // Authorized Admin
  const adminReq = { user: { role: "Admin" } };
  const adminRes = createMockRes();
  adminMiddleware(adminReq, adminRes, nextFn);
  assert.strictEqual(nextCalls.length, 1);

  // Unauthorized Patient
  const patientReq = { user: { role: "Patient" } };
  const patientRes = createMockRes();
  adminMiddleware(patientReq, patientRes, nextFn);
  assert.strictEqual(patientRes.statusCode, 403);
  assert.strictEqual(patientRes.jsonData.success, false);
  assert.ok(patientRes.jsonData.message.includes("Access denied"));
});

test("Authenticate: should reject request missing Authorization header", async () => {
  const req = { headers: {} };
  const res = createMockRes();
  await authenticate(req, res, () => {});

  assert.strictEqual(res.statusCode, 401);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("missing"));
});

test("Authenticate: should reject malformed token", async () => {
  const req = { headers: { authorization: "Bearer invalid.jwt.token" } };
  const res = createMockRes();
  await authenticate(req, res, () => {});

  assert.strictEqual(res.statusCode, 401);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("Invalid"));
});

// 5. Mongoose Models & Schemas Validation Tests
test("Models: User model schema validations and password method", async () => {
  const user = new User({});
  let err;
  try {
    await user.validate();
  } catch (e) {
    err = e;
  }
  assert.ok(err);
  assert.ok(err.errors.name);
  assert.ok(err.errors.mobile);
  assert.ok(err.errors.password);
  assert.ok(err.errors.role);

  // Invalid email test
  const invalidEmailUser = new User({
    name: "Test",
    mobile: "9999999999",
    email: "not-an-email",
    password: "secretpassword",
    role: "Patient",
  });
  let emailErr;
  try {
    await invalidEmailUser.validate();
  } catch (e) {
    emailErr = e;
  }
  assert.ok(emailErr);
  assert.ok(emailErr.errors.email);

  // Valid user instance & password compare
  const hashedPassword = await bcrypt.hash("secure123", 10);
  const validUser = new User({
    name: "Valid Patient",
    mobile: "9876543210",
    email: "patient@medx.com",
    password: hashedPassword,
    role: "Patient",
  });
  await validUser.validate();
  assert.strictEqual(validUser.status, "Active");

  const match = await validUser.comparePassword("secure123");
  assert.strictEqual(match, true);
  const mismatch = await validUser.comparePassword("wrongpass");
  assert.strictEqual(mismatch, false);

  // Password stripped in toJSON
  const jsonUser = validUser.toJSON();
  assert.strictEqual(jsonUser.password, undefined);
  assert.strictEqual(jsonUser.name, "Valid Patient");
});

test("Models: Doctor model schema and specialization alias", async () => {
  // Using specialization alias
  const doctorWithAlias = new Doctor({
    name: "Dr. Gregory House",
    mobile: "1122334455",
    email: "house@medx.com",
    specialization: "Diagnostics",
    timings: "9:00 AM - 5:00 PM",
  });
  await doctorWithAlias.validate();
  assert.strictEqual(doctorWithAlias.sepecialization, "Diagnostics");
  assert.strictEqual(doctorWithAlias.specialization, "Diagnostics");

  // Using original sepecialization field
  const doctorOriginal = new Doctor({
    name: "Dr. Lisa Cuddy",
    mobile: "5544332211",
    email: "cuddy@medx.com",
    sepecialization: "Endocrinology",
    timings: "10:00 AM - 4:00 PM",
  });
  await doctorOriginal.validate();
  assert.strictEqual(doctorOriginal.sepecialization, "Endocrinology");
  assert.strictEqual(doctorOriginal.specialization, "Endocrinology");
});

test("Models: Booking model status enum and required fields", async () => {
  const booking = new Booking({});
  let err;
  try {
    await booking.validate();
  } catch (e) {
    err = e;
  }
  assert.ok(err);
  assert.ok(err.errors.patient);
  assert.ok(err.errors.doctor);
  assert.ok(err.errors.date);
  assert.ok(err.errors.time);

  const validBooking = new Booking({
    patient: new mongoose.Types.ObjectId(),
    doctor: new mongoose.Types.ObjectId(),
    date: new Date(),
    time: "10:30 AM",
  });
  await validBooking.validate();
  assert.strictEqual(validBooking.status, "Pending");
});

test("Models: Visit, VisitDisease, and Test model validations", async () => {
  const visitId = new mongoose.Types.ObjectId();
  const diseaseId = new mongoose.Types.ObjectId();

  const visitDisease = new VisitDisease({
    visit: visitId,
    disease: "Hypertension",
    prescription: "Amlodipine 5mg once daily",
  });
  await visitDisease.validate();

  const test = new TestModel({
    visit: visitId,
    visitDisease: diseaseId,
    testName: "Complete Blood Count",
    testDate: new Date(),
    report: "/uploads/reports/cbc_report.pdf",
  });
  await test.validate();
});

// 6. Controller Logic & Validation Tests
test("AuthController: register requires all mandatory fields", async () => {
  const req = { body: { name: "Test" } };
  const res = createMockRes();
  await authController.register(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("required fields"));
});

test("AuthController: non-admin cannot register an Admin user", async () => {
  const req = {
    body: {
      name: "Attacker",
      mobile: "1231231234",
      email: "attacker@medx.com",
      password: "pass",
      role: "Admin",
    },
    user: { role: "Patient" },
  };
  const res = createMockRes();
  await authController.register(req, res, () => {});

  assert.strictEqual(res.statusCode, 403);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("Only administrators"));
});

test("AuthController: login requires identifier and password", async () => {
  const req = { body: {} };
  const res = createMockRes();
  await authController.login(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
});

test("AuthController: changePassword requires current and new password", async () => {
  const req = { user: { _id: new mongoose.Types.ObjectId() }, body: {} };
  const res = createMockRes();
  await authController.changePassword(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
});

test("UserController: updateUserStatus validates status enum", async () => {
  const req = {
    params: { id: new mongoose.Types.ObjectId() },
    body: { status: "InvalidStatus" },
    user: { _id: new mongoose.Types.ObjectId(), role: "Admin" },
  };
  const res = createMockRes();
  await userController.updateUserStatus(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("Invalid status"));
});

test("UserController: updateUserRole validates role enum", async () => {
  const req = {
    params: { id: new mongoose.Types.ObjectId() },
    body: { role: "SuperAdmin" },
    user: { _id: new mongoose.Types.ObjectId(), role: "Admin" },
  };
  const res = createMockRes();
  await userController.updateUserRole(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("Invalid role"));
});

test("DoctorController: createDoctor requires all mandatory fields", async () => {
  const req = { body: { name: "Dr. Smith" } };
  const res = createMockRes();
  await doctorController.createDoctor(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("required fields"));
});

test("BookingController: createBooking requires doctor, date, and time", async () => {
  const req = {
    user: { _id: new mongoose.Types.ObjectId(), role: "Patient" },
    body: { doctor: "" },
  };
  const res = createMockRes();
  await bookingController.createBooking(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("doctor, date, and time"));
});

test("BookingController: updateBookingStatus validates allowed enum values", async () => {
  const req = {
    params: { id: new mongoose.Types.ObjectId() },
    body: { status: "InvalidStatus" },
    user: { role: "Admin" },
  };
  const res = createMockRes();
  await bookingController.updateBookingStatus(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("Invalid status"));
});

test("BookingController: rescheduleBooking requires date and time", async () => {
  const req = {
    params: { id: new mongoose.Types.ObjectId() },
    body: {},
    user: { role: "Patient" },
  };
  const res = createMockRes();
  await bookingController.rescheduleBooking(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
});

test("VisitController: createVisit requires booking ID", async () => {
  const req = { body: {} };
  const res = createMockRes();
  await visitController.createVisit(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("Booking ID is required"));
});

test("DiseaseController: addDisease requires visit, disease, and prescription", async () => {
  const req = { body: {}, params: {} };
  const res = createMockRes();
  await diseaseController.addDisease(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("disease name, and prescription"));
});

test("TestController: createTest requires visitDisease, testName, and testDate", async () => {
  const req = { body: {} };
  const res = createMockRes();
  await testController.createTest(req, res, () => {});

  assert.strictEqual(res.statusCode, 400);
  assert.strictEqual(res.jsonData.success, false);
  assert.ok(res.jsonData.message.includes("visitDisease, testName, and testDate"));
});

test("Mailer: sendBookingNotification handles empty or missing patient gracefully", async () => {
  const result = await sendBookingNotification(null);
  assert.strictEqual(result, undefined);

  const mockBooking = {
    patient: { name: "John Doe", email: "johndoe@example.com" },
    doctor: { name: "Gregory House" },
    date: new Date(),
    time: "11:00 AM",
    status: "Confirmed",
  };
  const sent = await sendBookingNotification(mockBooking, "confirmed");
  assert.ok(sent);
  assert.strictEqual(sent.success, true);
});

// 7. Express App Routing Integration Tests
test("App Integration: Root '/' endpoint should respond with API info", async () => {
  await new Promise((resolve) => {
    const req = { method: "GET", url: "/", headers: {} };
    const res = createMockRes((r) => {
      assert.strictEqual(r.statusCode, 200);
      assert.strictEqual(r.jsonData.success, true);
      assert.ok(r.jsonData.data.version);
      assert.ok(r.jsonData.data.endpoints);
      resolve();
    });
    app.handle(req, res);
  });
});

test("App Integration: Health '/health' endpoint should respond with UP status", async () => {
  await new Promise((resolve) => {
    const req = { method: "GET", url: "/health", headers: {} };
    const res = createMockRes((r) => {
      assert.strictEqual(r.statusCode, 200);
      assert.strictEqual(r.jsonData.success, true);
      assert.strictEqual(r.jsonData.data.status, "UP");
      resolve();
    });
    app.handle(req, res);
  });
});

test("App Integration: API Health '/api/health' endpoint should respond with UP status", async () => {
  await new Promise((resolve) => {
    const req = { method: "GET", url: "/api/health", headers: {} };
    const res = createMockRes((r) => {
      assert.strictEqual(r.statusCode, 200);
      assert.strictEqual(r.jsonData.success, true);
      assert.strictEqual(r.jsonData.data.status, "UP");
      resolve();
    });
    app.handle(req, res);
  });
});

test("App Integration: Undefined route should return 404", async () => {
  await new Promise((resolve) => {
    const req = { method: "GET", url: "/api/non-existent-route-path", headers: {} };
    const res = createMockRes((r) => {
      assert.strictEqual(r.statusCode, 404);
      assert.strictEqual(r.jsonData.success, false);
      assert.ok(r.jsonData.message.includes("Route not found"));
      resolve();
    });
    app.handle(req, res);
  });
});

test("App Integration: Root '/' with HTML Accept header should serve index.html", async () => {
  await new Promise((resolve) => {
    const req = { method: "GET", url: "/", headers: { accept: "text/html,application/xhtml+xml" } };
    const res = createMockRes((r) => {
      assert.ok(r.filePath);
      assert.ok(r.filePath.endsWith("index.html"));
      resolve();
    });
    app.handle(req, res);
  });
});

test("App Integration: '/portal' should serve frontend portal index.html", async () => {
  await new Promise((resolve) => {
    const req = { method: "GET", url: "/portal", headers: {} };
    const res = createMockRes((r) => {
      assert.ok(r.filePath);
      assert.ok(r.filePath.endsWith("index.html"));
      resolve();
    });
    app.handle(req, res);
  });
});

