import { Router } from "express";
import {
  createFinancialReport,
  deleteFinancialReport,
  getFinancialReports,
  updateFinancialReport,
} from "../controllers/financialReportController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";
import { uploadPolicyDocument } from "../middleware/uploadMiddleware.js";

const router = Router();

router.get("/", getFinancialReports);
router.post("/", requireAdmin, uploadPolicyDocument, createFinancialReport);
router.put("/:id", requireAdmin, uploadPolicyDocument, updateFinancialReport);
router.delete("/:id", requireAdmin, deleteFinancialReport);

export default router;
