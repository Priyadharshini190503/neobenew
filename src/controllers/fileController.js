import { HttpError } from "../utils/httpError.js";
import {
  generatePresignedUrl,
  isS3Ready,
  resolveS3ObjectKey,
} from "../services/s3.service.js";

export const getFileViewUrl = async (req, res, next) => {
  try {
    if (!isS3Ready()) {
      throw new HttpError(503, "S3 credentials are not configured.");
    }

    const rawKey = req.query.key || req.query.url || "";
    const key = resolveS3ObjectKey(rawKey);

    if (!key) {
      throw new HttpError(400, "File key is required.");
    }

    const url = await generatePresignedUrl(key, 15 * 60);

    res.json({ url });
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404 || error.name === "NotFound") {
      next(new HttpError(404, "File not found."));
      return;
    }

    if (error.$metadata?.httpStatusCode === 403 || error.name === "AccessDenied") {
      next(new HttpError(403, "Access to the file is denied."));
      return;
    }

    next(error);
  }
};
