import { Router } from "express";
import {
  getAdminAuthConfig,
  loginAdmin,
  requestAdminPasswordOtp,
  resetAdminPassword,
  verifyAdminPasswordOtp,
} from "../controllers/authController.js";

const router = Router();

router.get("/config", getAdminAuthConfig);
router.post("/login", loginAdmin);
router.post("/forgot-password", requestAdminPasswordOtp);
router.post("/verify-otp", verifyAdminPasswordOtp);
router.post("/reset-password", resetAdminPassword);

export default router;
