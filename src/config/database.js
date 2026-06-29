import dns from "node:dns";
import mongoose from "mongoose";

const DEFAULT_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];

const configureDnsForSrvUri = (mongoUri) => {
  if (!mongoUri.startsWith("mongodb+srv://")) {
    return;
  }

  const dnsServers = (process.env.MONGODB_DNS_SERVERS || DEFAULT_DNS_SERVERS.join(","))
    .split(",")
    .map((server) => server.trim())
    .filter(Boolean);

  if (dnsServers.length > 0) {
    dns.setServers(dnsServers);
  }
};

const getDatabaseErrorMessage = (error) => {
  if (error.message?.includes("querySrv")) {
    return [
      "MongoDB SRV DNS lookup failed.",
      "Check that your Atlas URI is copied correctly, your network/DNS can resolve mongodb+srv records, and your Atlas Network Access allows your IP.",
      "If SRV DNS is blocked, use Atlas' standard connection string that starts with mongodb:// instead of mongodb+srv://.",
    ].join(" ");
  }

  return error.message;
};

export const connectDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI or MONGO_URI is not configured.");
  }

  mongoose.set("strictQuery", true);
  configureDnsForSrvUri(mongoUri);

  try {
    await mongoose.connect(mongoUri, {
      dbName: process.env.MONGODB_DB_NAME || undefined,
    });
  } catch (error) {
    throw new Error(getDatabaseErrorMessage(error), { cause: error });
  }
};
