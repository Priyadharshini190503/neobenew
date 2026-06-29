import { Router } from "express";
import { getFileViewUrl } from "../controllers/fileController.js";

const router = Router();

router.get("/view", getFileViewUrl);

export default router;
