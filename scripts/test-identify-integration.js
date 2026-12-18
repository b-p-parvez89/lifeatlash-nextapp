import assert from "node:assert/strict";
import mongoose from "mongoose";
import sharp from "sharp";
import { connectDB } from "../lib/db.js";
import Species from "../models/Species.js";
import { embedImage } from "../lib/image-embedding.js";
import {
  fetchReferenceImage,
  findBestSpeciesMatch,
  getReferenceImageUrls,
} from "../lib/visual-identification.js";

try {
  await connectDB();
  const records = await Species.find({ "system.status": "published" }).lean();
  const requestedSlug = process.argv[2];
  const species = records.find((record) =>
    (!requestedSlug || record.identity?.slug === requestedSlug) && getReferenceImageUrls(record).length > 0
  );
  assert.ok(species, requestedSlug
    ? `No published species with a reference image found for slug '${requestedSlug}'.`
    : "No published species with a reference image found.");

  const referenceUrl = getReferenceImageUrls(species)[0];
  const referenceImage = await fetchReferenceImage(referenceUrl);
  const referenceEmbedding = await embedImage(referenceImage.buffer, referenceImage.mimeType);
  const references = new Map([[referenceUrl, referenceEmbedding]]);
  const scanEmbedding = await embedImage(referenceImage.buffer, referenceImage.mimeType);
  const testThreshold = Number(process.env.IDENTIFY_TEST_MIN_SIMILARITY ?? 1);
  assert.ok(Number.isFinite(testThreshold) && testThreshold >= -1 && testThreshold <= 1);
  const match = findBestSpeciesMatch([species], references, scanEmbedding, testThreshold);
  assert.equal(String(match?._id), String(species._id), "The species reference image should match its stored species.");

  const pixels = Buffer.alloc(224 * 224 * 3);
  let state = 0x12345678;
  for (let index = 0; index < pixels.length; index += 1) {
    state = (1664525 * state + 1013904223) >>> 0;
    pixels[index] = state >>> 24;
  }
  const unknownImage = await sharp(pixels, { raw: { width: 224, height: 224, channels: 3 } }).png().toBuffer();
  const unknownEmbedding = await embedImage(unknownImage, "image/png");
  const unknownMatch = findBestSpeciesMatch([species], references, unknownEmbedding, testThreshold);
  assert.equal(unknownMatch, null, "A synthetic out-of-domain image should not match this species.");

  console.log(`Identify integration checks passed for ${species.identity.slug}.`);
} catch (error) {
  console.error("Identify integration checks failed:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
