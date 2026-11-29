const jwt = require("jsonwebtoken");
const config = require("../config/env");
const { User } = require("../model/dbmodel");
const { errorResponse } = require("../utils/response");

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return errorResponse(res, 401, "Authentication token missing or invalid format (Bearer token required)");
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, config.JWT_SECRET);
    } catch (jwtErr) {
      if (jwtErr.name === "TokenExpiredError") {
        return errorResponse(res, 401, "Token has expired, please log in again");
      }
      return errorResponse(res, 401, "Invalid authentication token");
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return errorResponse(res, 401, "User no longer exists");
    }

    if (user.status === "Blocked") {
      return errorResponse(res, 403, "Your account has been blocked. Please contact administration.");
    }

    req.user = user;
    next();
  } catch (error) {
    return errorResponse(res, 500, "Authentication error: " + error.message);
  }
};

const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return errorResponse(res, 401, "User is not authenticated");
    }
    if (!allowedRoles.includes(req.user.role)) {
      return errorResponse(
        res,
        403,
        `Access denied. Role '${req.user.role}' is not authorized to access this resource. Allowed roles: ${allowedRoles.join(", ")}`
      );
    }
    next();
  };
};

module.exports = {
  authenticate,
  authorize,
};
