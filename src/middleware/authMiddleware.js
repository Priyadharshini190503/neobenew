import { verifyAdminToken } from "../services/authService.js";
import { HttpError } from "../utils/httpError.js";

export const requireAdmin = (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length)
      : "";

    if (!token) {
      throw new HttpError(401, "Admin login is required.");
    }

    req.admin = verifyAdminToken(token);
    next();
  } catch (error) {
    next(error);
  }
};
