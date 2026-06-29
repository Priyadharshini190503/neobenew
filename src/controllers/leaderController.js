import crypto from "node:crypto";
import Leader from "../models/leaderModel.js";
import { deleteFileSafely, isS3Ready, uploadFile } from "../services/s3.service.js";

import { HttpError } from "../utils/httpError.js";

const imageFields = {
  cardFrontImage: "cardFront",
  cardInnerImage: "cardInner",
  bannerImage: "banner",
  quoteImage: "quote",
};

const toSlug = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const parseAchievements = (value) => {
  if (!value) return [];
  try {
    const achievements = JSON.parse(value);
    return Array.isArray(achievements)
      ? achievements
          .map((achievement) => ({
            title: achievement.title?.trim() || "",
            description: achievement.description?.trim() || "",
          }))
          .filter((achievement) => achievement.title || achievement.description)
      : [];
  } catch {
    throw new HttpError(400, "Achievements must be valid JSON.");
  }
};

const publicLeader = (leader) => ({
  ...leader,
  images: leader.images || {},
});

const uploadLeaderFiles = async (files = {}) => {
  const uploadedImages = {};

  for (const [fieldName, imageKey] of Object.entries(imageFields)) {
    const file = files[fieldName]?.[0];
    if (!file) continue;

    const uploadResult = await uploadFile(file, "leadership");
    uploadedImages[imageKey] = {
      url: uploadResult.url,
      publicId: uploadResult.publicId,
      resourceType: uploadResult.resourceType,
    };
  }

  return uploadedImages;
};

const deleteImages = async (images = {}) => {
  await Promise.all(
    Object.values(images)
      .filter((image) => image?.publicId)
      .map((image) => deleteFileSafely(image.publicId))
  );
};

export const getLeaders = async (_req, res, next) => {
  try {
    const leaders = await Leader.findAll();
    res.json(leaders.map(publicLeader));
  } catch (error) {
    next(error);
  }
};

export const getLeaderBySlug = async (req, res, next) => {
  try {
    const requestedSlug = toSlug(req.params.slug);
    let leader = await Leader.findBySlug(requestedSlug);

    if (!leader) {
      const leaders = await Leader.findAll();
      leader = leaders.find((item) => toSlug(item.fullName) === requestedSlug);
    }

    if (!leader) {
      throw new HttpError(404, "Leader not found.");
    }
    res.json(publicLeader(leader));
  } catch (error) {
    next(error);
  }
};

export const createLeader = async (req, res, next) => {
  try {
    if (!isS3Ready()) {
      throw new HttpError(500, "S3 credentials are not configured.");
    }

    const { fullName, designation, companyName } = req.body;
    if (!fullName || !designation || !companyName) {
      throw new HttpError(400, "Full name, designation, and company name are required.");
    }

    const images = await uploadLeaderFiles(req.files);
    if (!images.cardFront || !images.banner) {
      throw new HttpError(400, "Card front image and banner image are required.");
    }

    const now = new Date().toISOString();
    const leader = publicLeader({
      id: crypto.randomUUID(),
      fullName: fullName.trim(),
      slug: toSlug(req.body.slug || fullName),
      designation: designation.trim(),
      companyName: companyName.trim(),
      quote: req.body.quote?.trim() || "",
      biography: req.body.biography?.trim() || "",
      supportLine: req.body.supportLine?.trim() || "",
      secondQuote: req.body.secondQuote?.trim() || "",
      achievements: parseAchievements(req.body.achievements),
      images,
      createdAt: now,
      updatedAt: now,
    });

    await Leader.create(leader);
    res.status(201).json(leader);
  } catch (error) {
    next(error);
  }
};

export const updateLeader = async (req, res, next) => {
  try {
    const existingLeader = await Leader.findById(req.params.id);
    if (!existingLeader) {
      throw new HttpError(404, "Leader not found.");
    }

    if (Object.keys(req.files || {}).length > 0 && !isS3Ready()) {
      throw new HttpError(500, "S3 credentials are not configured.");
    }

    const uploadedImages = await uploadLeaderFiles(req.files);
    const nextImages = {
      ...(existingLeader.images || {}),
      ...uploadedImages,
    };

    await deleteImages(
      Object.fromEntries(
        Object.entries(uploadedImages).map(([key]) => [key, existingLeader.images?.[key]])
      )
    );

    const fullName = req.body.fullName?.trim() || existingLeader.fullName;
    const updatedLeader = publicLeader({
      ...existingLeader,
      fullName,
      slug: toSlug(req.body.slug || fullName),
      designation: req.body.designation?.trim() || existingLeader.designation,
      companyName: req.body.companyName?.trim() || existingLeader.companyName,
      quote: req.body.quote?.trim() || "",
      biography: req.body.biography?.trim() || "",
      supportLine: req.body.supportLine?.trim() || "",
      secondQuote: req.body.secondQuote?.trim() || "",
      achievements: parseAchievements(req.body.achievements),
      images: nextImages,
      updatedAt: new Date().toISOString(),
    });

    await Leader.updateById(req.params.id, updatedLeader);
    res.json(updatedLeader);
  } catch (error) {
    next(error);
  }
};

export const deleteLeader = async (req, res, next) => {
  try {
    const leader = await Leader.findById(req.params.id);
    if (!leader) {
      throw new HttpError(404, "Leader not found.");
    }

    if (isS3Ready()) {
      await deleteImages(leader.images);
    }

    await Leader.deleteById(req.params.id);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
};
