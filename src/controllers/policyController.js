import crypto from "node:crypto";
import Policy from "../models/policyModel.js";
import { deleteFileSafely, uploadFile } from "../services/s3.service.js";
import { HttpError } from "../utils/httpError.js";
import { normalizePolicy, sortPolicies } from "../utils/policyFormatter.js";
import { isS3Ready } from "../services/s3.service.js";

export const getPolicies = async (_req, res, next) => {
  try {
    const policies = await Policy.findAll();
    res.json(sortPolicies(policies.map(normalizePolicy)));
  } catch (error) {
    next(error);
  }
};

export const createPolicy = async (req, res, next) => {
  try {
    if (!isS3Ready()) {
      throw new HttpError(500, "S3 credentials are not configured.");
    }

    if (!req.file) {
      throw new HttpError(400, "Policy document is required.");
    }

    const { name, policyDate, year, month } = req.body;
    const date = policyDate ? new Date(`${policyDate}T00:00:00`) : null;
    const nextYear = date && !Number.isNaN(date.getTime()) ? date.getFullYear() : year;
    const nextMonth = date && !Number.isNaN(date.getTime()) ? date.getMonth() + 1 : month;

    if (!name || !nextYear || !nextMonth) {
      throw new HttpError(400, "Name and policy date are required.");
    }

    const uploadResult = await uploadFile(req.file, "policies");
    const policy = normalizePolicy({
      id: crypto.randomUUID(),
      name: name.trim(),
      url: uploadResult.url,
      publicId: uploadResult.publicId,
      resourceType: uploadResult.resourceType,
      year: nextYear,
      month: nextMonth,
      policyDate,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    await Policy.create(policy);
    res.status(201).json(policy);
  } catch (error) {
    next(error);
  }
};

export const updatePolicy = async (req, res, next) => {
  try {
    if (req.file && !isS3Ready()) {
      throw new HttpError(500, "S3 credentials are not configured.");
    }

    const existingPolicy = await Policy.findById(req.params.id);

    if (!existingPolicy) {
      throw new HttpError(404, "Policy not found.");
    }

    let fileDetails = {};

    if (req.file) {
      const uploadResult = await uploadFile(req.file, "policies");
      fileDetails = {
        url: uploadResult.url,
        publicId: uploadResult.publicId,
        resourceType: uploadResult.resourceType,
      };

      if (existingPolicy.publicId) {
        await deleteFileSafely(existingPolicy.publicId);
      }
    }

    const policyDate = req.body.policyDate || existingPolicy.policyDate;
    const date = policyDate ? new Date(`${policyDate}T00:00:00`) : null;
    const nextYear =
      date && !Number.isNaN(date.getTime())
        ? date.getFullYear()
        : req.body.year || existingPolicy.year;
    const nextMonth =
      date && !Number.isNaN(date.getTime())
        ? date.getMonth() + 1
        : req.body.month || existingPolicy.month;

    if (!nextYear || !nextMonth) {
      throw new HttpError(400, "Policy date is required.");
    }

    const updatedPolicy = normalizePolicy({
      ...existingPolicy,
      ...fileDetails,
      name: req.body.name?.trim() || existingPolicy.name,
      year: nextYear,
      month: nextMonth,
      policyDate,
      updatedAt: new Date().toISOString(),
    });

    await Policy.updateById(req.params.id, updatedPolicy);
    res.json(updatedPolicy);
  } catch (error) {
    next(error);
  }
};

export const deletePolicy = async (req, res, next) => {
  try {
    const policy = await Policy.findById(req.params.id);

    if (!policy) {
      throw new HttpError(404, "Policy not found.");
    }

    if (policy.publicId && isS3Ready()) {
      await deleteFileSafely(policy.publicId);
    }

    await Policy.deleteById(req.params.id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
