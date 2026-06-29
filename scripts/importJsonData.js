import "dotenv/config";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/database.js";
import FinancialReport from "../src/models/financialReportModel.js";
import Policy from "../src/models/policyModel.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, "../data");

const readJsonArray = async (fileName) => {
  try {
    const contents = await readFile(path.join(dataDir, fileName), "utf8");
    return JSON.parse(contents);
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
};

const upsertRecords = async (records, model) => {
  let imported = 0;

  for (const record of records) {
    const existingRecord = await model.findById(record.id);

    if (existingRecord) {
      await model.updateById(record.id, record);
    } else {
      await model.create(record);
    }

    imported += 1;
  }

  return imported;
};

try {
  await connectDatabase();

  const [policies, financialReports] = await Promise.all([
    readJsonArray("policies.json"),
    readJsonArray("financialReports.json"),
  ]);

  const importedPolicies = await upsertRecords(policies, Policy);
  const importedFinancialReports = await upsertRecords(
    financialReports,
    FinancialReport
  );

  console.log(`Imported ${importedPolicies} policies.`);
  console.log(`Imported ${importedFinancialReports} financial reports.`);
} catch (error) {
  console.error("Import failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
