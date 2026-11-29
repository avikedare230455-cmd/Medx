const { errorResponse } = require("../utils/response");

const errorHandler = (err, req, res, next) => {
  console.error("Error occurred:", err);

  // Mongoose Validation Error
  if (err.name === "ValidationError") {
    const errors = Object.values(err.errors).map((e) => e.message);
    return errorResponse(res, 400, "Validation Error", errors);
  }

  // Mongoose Duplicate Key Error (code 11000)
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    const fieldName = fields.join(", ") || "field";
    return errorResponse(
      res,
      409,
      `Duplicate entry: A record with this ${fieldName} already exists.`
    );
  }

  // Mongoose Invalid ObjectId CastError
  if (err.name === "CastError" && err.kind === "ObjectId") {
    return errorResponse(res, 400, `Invalid ID format for: ${err.path}`);
  }

  // JWT Errors
  if (err.name === "JsonWebTokenError") {
    return errorResponse(res, 401, "Invalid token");
  }
  if (err.name === "TokenExpiredError") {
    return errorResponse(res, 401, "Token expired");
  }

  // Default server error
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  return errorResponse(res, statusCode, message);
};

module.exports = errorHandler;
