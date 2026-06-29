import crypto from "node:crypto";
import { promisify } from "node:util";
import { getAdminEmail, getAdminPassword } from "../config/adminConfig.js";
import Admin from "../models/adminModel.js";
import { HttpError } from "../utils/httpError.js";

const scrypt = promisify(crypto.scrypt);
const KEY_LENGTH = 64;

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString("base64url");
  const derivedKey = await scrypt(password, salt, KEY_LENGTH);

  return `scrypt:${salt}:${derivedKey.toString("base64url")}`;
};

const verifyPassword = async (password, passwordHash) => {
  const [algorithm, salt, storedHash] = passwordHash.split(":");

  if (algorithm !== "scrypt" || !salt || !storedHash) {
    throw new HttpError(500, "Stored admin password hash is invalid.");
  }

  const derivedKey = await scrypt(password, salt, KEY_LENGTH);
  const storedBuffer = Buffer.from(storedHash, "base64url");

  return (
    storedBuffer.length === derivedKey.length &&
    crypto.timingSafeEqual(storedBuffer, derivedKey)
  );
};

export const getOrCreateAdmin = async () => {
  const email = getAdminEmail();
  const existingAdmin = await Admin.findByEmail(email);

  if (existingAdmin) {
    return existingAdmin;
  }

  const passwordHash = await hashPassword(getAdminPassword());
  return Admin.create({ email, passwordHash });
};

export const validateAdminLogin = async ({ email, password }) => {
  const adminEmail = getAdminEmail();

  if (email.trim().toLowerCase() !== adminEmail.toLowerCase()) {
    throw new HttpError(401, "Invalid admin credentials.");
  }

  const admin = await getOrCreateAdmin();
  const isValidPassword = await verifyPassword(password, admin.passwordHash);

  if (!isValidPassword) {
    throw new HttpError(401, "Invalid admin credentials.");
  }

  return {
    email: admin.email,
  };
};

export const updateAdminPassword = async (newPassword) => {
  await getOrCreateAdmin();

  const passwordHash = await hashPassword(newPassword);
  const admin = await Admin.updatePasswordByEmail(getAdminEmail(), passwordHash);

  if (!admin) {
    throw new HttpError(500, "Failed to update admin password.");
  }

  return {
    email: admin.email,
  };
};
