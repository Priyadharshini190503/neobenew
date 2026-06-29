import crypto from "node:crypto";
import { HttpError } from "../utils/httpError.js";

const TOKEN_TTL_SECONDS = 60 * 60 * 8;

const getSecret = () => {
  if (!process.env.ADMIN_TOKEN_SECRET) {
    throw new HttpError(500, "Admin token secret is not configured.");
  }

  return process.env.ADMIN_TOKEN_SECRET;
};

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

const decode = (value) => JSON.parse(Buffer.from(value, "base64url").toString("utf8"));

const sign = (payload) =>
  crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");

export const createAdminToken = ({ email }) => {
  const payload = encode({
    email,
    role: "admin",
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  });

  return `${payload}.${sign(payload)}`;
};

export const verifyAdminToken = (token) => {
  const [payload, signature] = token.split(".");

  if (!payload || !signature || signature !== sign(payload)) {
    throw new HttpError(401, "Invalid admin token.");
  }

  const admin = decode(payload);

  if (!admin.exp || admin.exp < Math.floor(Date.now() / 1000)) {
    throw new HttpError(401, "Admin session expired.");
  }

  if (admin.role !== "admin") {
    throw new HttpError(403, "Admin access is required.");
  }

  return admin;
};
