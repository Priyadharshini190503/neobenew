import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/svg+xml",
]);

const ALLOWED_DOCUMENT_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
]);

const ALLOWED_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".svg",
  ".pdf",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".ppt",
  ".pptx",
  ".txt",
  ".csv",
]);

const INLINE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".svg",
  ".pdf",
  ".txt",
  ".csv",
]);

const CONTENT_TYPES_BY_EXTENSION = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".gif", "image/gif"],
  [".webp", "image/webp"],
  [".svg", "image/svg+xml"],
  [".pdf", "application/pdf"],
  [".doc", "application/msword"],
  [".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  [".xls", "application/vnd.ms-excel"],
  [".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  [".ppt", "application/vnd.ms-powerpoint"],
  [".pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  [".txt", "text/plain"],
  [".csv", "text/csv"],
]);

const IGNORABLE_DELETE_ERROR_NAMES = new Set([
  "NoSuchKey",
  "NotFound",
  "AccessDenied",
  "AccessDeniedException",
  "Forbidden",
  "AllAccessDisabled",
  "InvalidAccessKeyId",
  "SignatureDoesNotMatch",
  "ExpiredToken",
  "ExpiredTokenException",
]);

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB
let s3Client;

const normalizeExtension = (filename) => {
  const lower = filename.toLowerCase();
  const match = lower.match(/\.[a-z0-9]+$/);
  return match ? match[0] : "";
};

const buildObjectKey = (folder, originalname) => {
  const extension = normalizeExtension(originalname);
  const baseName =
    originalname.replace(/\.[a-z0-9]+$/i, "").replace(/[^a-zA-Z0-9-_ ]/g, "") ||
    "file";
  const sanitizedBase = baseName.trim().replace(/\s+/g, "-").toLowerCase() || "file";
  const uniqueId =
    Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  const filePart = extension
    ? `${sanitizedBase}-${uniqueId}${extension}`
    : `${sanitizedBase}-${uniqueId}`;
  return `${folder.replace(/\/+$/, "")}/${filePart}`;
};

const getFileNameFromKey = (key) => key.split("/").pop() || "file";

const getContentTypeFromKey = (key) =>
  CONTENT_TYPES_BY_EXTENSION.get(normalizeExtension(getFileNameFromKey(key))) ||
  "application/octet-stream";

const getResponseDisposition = (key) => {
  const extension = normalizeExtension(getFileNameFromKey(key));

  if (INLINE_EXTENSIONS.has(extension)) {
    return "inline";
  }

  const fileName = getFileNameFromKey(key).replace(/"/g, "");
  return `attachment; filename="${fileName}"`;
};

const validateFile = (file) => {
  if (!file || !file.buffer || !file.size) {
    throw new Error("File is required.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("File exceeds the maximum allowed size of 20 MB.");
  }

  const mimeType = file.mimetype || "";
  const extension = normalizeExtension(file.originalname);

  if (ALLOWED_IMAGE_TYPES.has(mimeType) || ALLOWED_DOCUMENT_TYPES.has(mimeType)) {
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      throw new Error(
        `File extension "${extension}" is not allowed for MIME type "${mimeType}".`
      );
    }
    return;
  }

  throw new Error(
    `Unsupported file type "${mimeType}". Allowed types are images and PDFs/documents.`
  );
};

const getFileCategory = (mimeType) => {
  if (ALLOWED_IMAGE_TYPES.has(mimeType)) return "image";
  if (mimeType === "application/pdf") return "pdf";
  return "document";
};

const hasS3Config = () =>
  Boolean(
    process.env.AWS_BUCKET_NAME &&
      process.env.AWS_REGION &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY
  );

const getS3Client = () => {
  if (!hasS3Config()) {
    throw new Error("S3 credentials are not configured.");
  }

  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
  }

  return s3Client;
};

export const isS3Ready = () => hasS3Config();

export const resolveS3ObjectKey = (value = "") => {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return "";
  }

  try {
    const parsedUrl = new URL(trimmedValue);
    return decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ""));
  } catch {
    return trimmedValue.replace(/^\/+/, "");
  }
};

export const uploadFile = async (file, folder = "uploads") => {
  if (!hasS3Config()) {
    throw new Error("S3 credentials are not configured.");
  }

  validateFile(file);

  const mimeType = file.mimetype || "application/octet-stream";
  const key = buildObjectKey(folder, file.originalname);
  const contentType = mimeType;

  const upload = new Upload({
    client: getS3Client(),
    params: {
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: key,
      Body: file.buffer,
      ContentType: contentType,
      // ACL: "public-read",
    },
  });

  await upload.done();

  const publicUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;

  return {
    url: publicUrl,
    publicId: key,
    resourceType: getFileCategory(mimeType),
  };
};

export const generatePresignedUrl = async (key, expiresIn = 15 * 60) => {
  if (!hasS3Config()) {
    throw new Error("S3 credentials are not configured.");
  }

  const objectKey = resolveS3ObjectKey(key);

  if (!objectKey) {
    throw new Error("File key is required.");
  }

  const client = getS3Client();
  await client.send(
    new HeadObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: objectKey,
    })
  );

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: process.env.AWS_BUCKET_NAME,
      Key: objectKey,
      ResponseContentType: getContentTypeFromKey(objectKey),
      ResponseContentDisposition: getResponseDisposition(objectKey),
    }),
    { expiresIn }
  );
};

const shouldIgnoreDeleteError = (error) =>
  Boolean(
    IGNORABLE_DELETE_ERROR_NAMES.has(error?.name) ||
      error?.$metadata?.httpStatusCode === 403 ||
      error?.$metadata?.httpStatusCode === 404 ||
      error?.Code === "AccessDenied" ||
      error?.Code === "NoSuchKey"
  );

const logDeleteError = (key, error, ignored) => {
  const logPayload = {
    key,
    name: error?.name,
    code: error?.Code,
    message: error?.message,
    httpStatusCode: error?.$metadata?.httpStatusCode,
    requestId: error?.$metadata?.requestId,
    extendedRequestId: error?.$metadata?.extendedRequestId,
    retryable: error?.retryable,
    ignored,
    error,
  };

  if (ignored) {
    console.warn("[S3 DELETE FAILED]", logPayload);
    return;
  }

  console.error("[S3 DELETE FAILED]", logPayload);
};

export const deleteFileSafely = async (key) => {
  if (!key) return;

  if (!hasS3Config()) {
    return;
  }

  try {
    await getS3Client().send(
      new DeleteObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME,
        Key: key,
      })
    );
  } catch (error) {
    logDeleteError(key, error, shouldIgnoreDeleteError(error));
  }
};

export const deleteFile = deleteFileSafely;

export const getPublicUrl = (key) => {
  if (!key) return "";
  return `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
};
