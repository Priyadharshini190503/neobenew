import multer from "multer";

export const uploadPolicyDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
}).single("file");

export const uploadLeaderImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
}).fields([
  { name: "cardFrontImage", maxCount: 1 },
  { name: "cardInnerImage", maxCount: 1 },
  { name: "bannerImage", maxCount: 1 },
  { name: "quoteImage", maxCount: 1 },
]);
