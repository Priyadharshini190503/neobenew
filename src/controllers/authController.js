import crypto from "node:crypto";
import { getAdminEmail } from "../config/adminConfig.js";
import {
  updateAdminPassword,
  validateAdminLogin,
} from "../services/adminService.js";
import { createAdminToken } from "../services/authService.js";
import { sendAdminPasswordOtp } from "../services/mailService.js";
import { HttpError } from "../utils/httpError.js";

const OTP_TTL_MS = 10 * 60 * 1000;
const passwordResetOtps = new Map();
const passwordResetTokens = new Map();

const createOtp = () => crypto.randomInt(100000, 1000000).toString();
const createResetToken = () => crypto.randomBytes(32).toString("hex");

export const getAdminAuthConfig = async (_req, res, next) => {
  try {
    res.json({
      adminEmail: getAdminEmail(),
    });
  } catch (error) {
    next(error);
  }
};

export const loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new HttpError(400, "Email and password are required.");
    }

    const admin = await validateAdminLogin({ email, password });

    res.json({
      token: createAdminToken({ email: admin.email }),
      admin,
    });
  } catch (error) {
    next(error);
  }
};

export const requestAdminPasswordOtp = async (req, res, next) => {
  try {
    const email = getAdminEmail();

    const otp = createOtp();
    await sendAdminPasswordOtp({ to: email, otp });

    passwordResetOtps.set(email, {
      otp,
      expiresAt: Date.now() + OTP_TTL_MS,
    });

    res.json({
      success: true,
      message: "OTP sent to the admin email.",
    });
  } catch (error) {
    next(error);
  }
};

export const verifyAdminPasswordOtp = async (req, res, next) => {
  try {
    const { otp } = req.body;
    const email = getAdminEmail();

    if (!otp) {
      throw new HttpError(400, "OTP is required.");
    }

    const otpRecord = passwordResetOtps.get(email);

    if (!otpRecord || otpRecord.otp !== otp) {
      throw new HttpError(401, "Invalid OTP.");
    }

    if (otpRecord.expiresAt < Date.now()) {
      passwordResetOtps.delete(email);
      throw new HttpError(401, "OTP has expired.");
    }

    passwordResetOtps.delete(email);
    const resetToken = createResetToken();
    passwordResetTokens.set(resetToken, {
      email,
      expiresAt: Date.now() + OTP_TTL_MS,
    });

    res.json({
      success: true,
      message: "OTP verified successfully.",
      resetToken,
    });
  } catch (error) {
    next(error);
  }
};

export const resetAdminPassword = async (req, res, next) => {
  try {
    const { resetToken, newPassword } = req.body;

    if (!resetToken || !newPassword) {
      throw new HttpError(400, "Reset token and new password are required.");
    }

    if (newPassword.length < 8) {
      throw new HttpError(400, "New password must be at least 8 characters.");
    }

    const resetRecord = passwordResetTokens.get(resetToken);

    if (!resetRecord || resetRecord.email !== getAdminEmail()) {
      throw new HttpError(401, "Invalid reset token.");
    }

    if (resetRecord.expiresAt < Date.now()) {
      passwordResetTokens.delete(resetToken);
      throw new HttpError(401, "Reset session has expired.");
    }

    await updateAdminPassword(newPassword);
    passwordResetTokens.delete(resetToken);

    res.json({
      success: true,
      message: "Admin password reset successfully.",
    });
  } catch (error) {
    next(error);
  }
};
