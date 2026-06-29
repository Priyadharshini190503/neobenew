const hasMongoUri = () => Boolean(process.env.MONGO_URI || process.env.MONGODB_URI);

const getMissingEnv = (keys) => keys.filter((key) => !process.env[key]);

export const validateRuntimeEnv = () => {
  const missingRequiredEnv = getMissingEnv([
    "ADMIN_EMAIL",
    "ADMIN_PASSWORD",
    "ADMIN_TOKEN_SECRET",
  ]);

  if (!hasMongoUri()) {
    missingRequiredEnv.unshift("MONGO_URI or MONGODB_URI");
  }

  if (missingRequiredEnv.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingRequiredEnv.join(", ")}`
    );
  }

  const missingAwsEnv = getMissingEnv([
    "AWS_BUCKET_NAME",
    "AWS_REGION",
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
  ]);

  if (missingAwsEnv.length > 0) {
    console.warn(
      `S3 upload routes are disabled until these env vars are set: ${missingAwsEnv.join(", ")}`
    );
  }

  const missingSmtpEnv = getMissingEnv([
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",
  ]);
  const missingGraphEnv = getMissingEnv([
    "MS_TENANT_ID",
    "MS_CLIENT_ID",
    "MS_CLIENT_SECRET",
    "MS_SENDER_EMAIL",
  ]);

  if (missingSmtpEnv.length > 0 && missingGraphEnv.length > 0) {
    console.warn(
      `Admin forgot-password emails are disabled until SMTP env vars (${missingSmtpEnv.join(", ")}) or Microsoft Graph env vars (${missingGraphEnv.join(", ")}) are set.`
    );
  }
};
