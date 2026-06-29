import { Router } from "express";
import {
  createPolicy,
  deletePolicy,
  getPolicies,
  updatePolicy,
} from "../controllers/policyController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";
import { uploadPolicyDocument } from "../middleware/uploadMiddleware.js";

const router = Router();

router.get("/", getPolicies);
router.post("/", requireAdmin, uploadPolicyDocument, createPolicy);
router.put("/:id", requireAdmin, uploadPolicyDocument, updatePolicy);
router.delete("/:id", requireAdmin, deletePolicy);

export default router;
