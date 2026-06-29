import { Router } from "express";
import {
  createLeader,
  deleteLeader,
  getLeaderBySlug,
  getLeaders,
  updateLeader,
} from "../controllers/leaderController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";
import { uploadLeaderImages } from "../middleware/uploadMiddleware.js";

const router = Router();

router.get("/", getLeaders);
router.get("/:slug", getLeaderBySlug);
router.post("/", requireAdmin, uploadLeaderImages, createLeader);
router.put("/:id", requireAdmin, uploadLeaderImages, updateLeader);
router.delete("/:id", requireAdmin, deleteLeader);

export default router;
