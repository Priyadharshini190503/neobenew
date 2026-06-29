import crypto from "node:crypto";
import { isS3Ready } from "../services/s3.service.js";
import FinancialReport from "../models/financialReportModel.js";
import {
  deleteFileSafely,
  uploadFile,
} from "../services/s3.service.js";
import { HttpError } from "../utils/httpError.js";
import { normalizePolicy, sortPolicies } from "../utils/policyFormatter.js";

export const getFinancialReports = async (_req, res, next) => {
  try {
    const reports = await FinancialReport.findAll();
    res.json(sortPolicies(reports.map(normalizePolicy)));
  } catch (error) {
    next(error);
  }
};

export const createFinancialReport = async (req, res, next) => {
  try {
    if (!isS3Ready()) {
      throw new HttpError(500, "S3 credentials are not configured.");
    }

    if (!req.file) {
      throw new HttpError(400, "Financial report document is required.");
    }

    const { name, reportDate } = req.body;
    const date = reportDate ? new Date(`${reportDate}T00:00:00`) : null;

    if (!name || !reportDate || Number.isNaN(date?.getTime())) {
      throw new HttpError(400, "Name and report date are required.");
    }

    const uploadResult = await uploadFile(
      req.file,
      "neo-financial-reports"
    );
    const report = normalizePolicy({
      id: crypto.randomUUID(),
      name: name.trim(),
      url: uploadResult.url,
      publicId: uploadResult.publicId,
      resourceType: uploadResult.resourceType,
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      reportDate,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await FinancialReport.create(report);
    res.status(201).json(report);
  } catch (error) {
    next(error);
  }
};

export const updateFinancialReport = async (req, res, next) => {
  try {
    if (req.file && !isS3Ready()) {
      throw new HttpError(500, "S3 credentials are not configured.");
    }

    const existingReport = await FinancialReport.findById(req.params.id);

    if (!existingReport) {
      throw new HttpError(404, "Financial report not found.");
    }

    let fileDetails = {};

    if (req.file) {
      const uploadResult = await uploadFile(
        req.file,
        "neo-financial-reports"
      );
      fileDetails = {
        url: uploadResult.url,
        publicId: uploadResult.publicId,
        resourceType: uploadResult.resourceType,
      };

      if (existingReport.publicId) {
        await deleteFileSafely(existingReport.publicId);
      }
    }

    const reportDate = req.body.reportDate || existingReport.reportDate;
    const date = reportDate ? new Date(`${reportDate}T00:00:00`) : null;

    if (!reportDate || Number.isNaN(date?.getTime())) {
      throw new HttpError(400, "Report date is required.");
    }

    const updatedReport = normalizePolicy({
      ...existingReport,
      ...fileDetails,
      name: req.body.name?.trim() || existingReport.name,
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      reportDate,
      updatedAt: new Date().toISOString(),
    });

    await FinancialReport.updateById(req.params.id, updatedReport);
    res.json(updatedReport);
  } catch (error) {
    next(error);
  }
};

export const deleteFinancialReport = async (req, res, next) => {
  try {
    const report = await FinancialReport.findById(req.params.id);

    if (!report) {
      throw new HttpError(404, "Financial report not found.");
    }

    if (report.publicId && isS3Ready()) {
      await deleteFileSafely(report.publicId);
    }

    await FinancialReport.deleteById(req.params.id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
