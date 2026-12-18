import { createHash } from "node:crypto";
import { isIP } from "node:net";
import sharp from "sharp";
import { embedImage, MODEL_KEY } from "./image-embedding.js";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 25_000_000;

const SUPPORTED_IMAGE_TYPES = new Map([
  ["image/jpeg", "jpeg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);

export class IdentifyError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "IdentifyError";
    this.status = status;
  }
}

export function getReferenceImageUrls(species) {
  const media = species?.media || {};
  const references = [media.coverImage, ...(media.images || []), ...(media.gallery || [])];
  return [...new Set(references
    .filter((item) => item && (!item.resourceType || item.resourceType === "image"))
    .map((item) => item.secureUrl || item.url)
    .filter((url) => typeof url === "string" && url.length > 0))];
}

export function getSimilarityThreshold(value = process.env.IDENTIFY_MIN_SIMILARITY) {
  if (value === undefined || value.trim() === "") {
    throw new IdentifyError("Image matching is not configured: set IDENTIFY_MIN_SIMILARITY after calibration.", 503);
  }
  const threshold = Number(value);
  if (!Number.isFinite(threshold) || threshold < -1 || threshold > 1) {
    throw new IdentifyError("IDENTIFY_MIN_SIMILARITY must be a number from -1 to 1.", 503);
  }
  return threshold;
}

export function cosineSimilarity(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length || left.length === 0) {
    throw new Error("Cannot compare embeddings with different dimensions.");
  }
  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index += 1) {
    dotProduct += left[index] * right[index];
    leftMagnitude += left[index] * left[index];
    rightMagnitude += right[index] * right[index];
  }
  if (!leftMagnitude || !rightMagnitude) throw new Error("Cannot compare an empty embedding.");
  return dotProduct / Math.sqrt(leftMagnitude * rightMagnitude);
}

export function findBestSpeciesMatch(speciesRecords, embeddingByUrl, scanEmbedding, threshold) {
  let best = null;
  for (const species of speciesRecords) {
    for (const url of getReferenceImageUrls(species)) {
      const embedding = embeddingByUrl.get(url);
      if (!embedding) continue;
      const score = cosineSimilarity(scanEmbedding, embedding);
      if (score >= threshold && (!best || score > best.score)) best = { species, score };
    }
  }
  return best?.species || null;
}

export function getUrlHash(url) {
  return createHash("sha256").update(url).digest("hex");
}

export async function validateImageBuffer(buffer, mimeType) {
  const expectedFormat = SUPPORTED_IMAGE_TYPES.get(mimeType);
  if (!expectedFormat) {
    throw new IdentifyError("Supported image types are JPEG, PNG, WebP, and AVIF.");
  }
  if (!buffer?.length || buffer.length > MAX_IMAGE_BYTES) {
    throw new IdentifyError("Image must be non-empty and no larger than 8 MB.");
  }

  let metadata;
  try {
    metadata = await sharp(buffer, { failOn: "error", limitInputPixels: MAX_IMAGE_PIXELS }).metadata();
  } catch {
    throw new IdentifyError("The uploaded file is not a valid supported image.");
  }
  if (metadata.format !== expectedFormat || !metadata.width || !metadata.height) {
    throw new IdentifyError("Image content does not match its declared image type.");
  }
  if (metadata.width * metadata.height > MAX_IMAGE_PIXELS) {
    throw new IdentifyError("Image dimensions exceed the 25-megapixel limit.");
  }
  return metadata;
}

function assertSafeReferenceUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("A species reference image has an invalid URL.");
  }
  const hostname = url.hostname.toLowerCase();
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    hostname === "localhost" ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    isIP(hostname)
  ) {
    throw new Error("Species reference images must use a public HTTPS URL.");
  }
  return url;
}

export async function fetchReferenceImage(url) {
  assertSafeReferenceUrl(url);
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!response.ok || !response.body) {
    throw new Error(`Could not load a species reference image (HTTP ${response.status}).`);
  }
  const mimeType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!SUPPORTED_IMAGE_TYPES.has(mimeType)) {
    throw new Error("A species reference URL did not return a supported image type.");
  }
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_IMAGE_BYTES) throw new Error("A species reference image exceeds the 8 MB limit.");

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_IMAGE_BYTES) {
      await reader.cancel();
      throw new Error("A species reference image exceeds the 8 MB limit.");
    }
    chunks.push(Buffer.from(value));
  }
  const buffer = Buffer.concat(chunks, size);
  await validateImageBuffer(buffer, mimeType);
  return { buffer, mimeType };
}

export async function ensureReferenceEmbeddings(speciesRecords, EmbeddingModel, { forceRefresh = false } = {}) {
  const urls = [...new Set(speciesRecords.flatMap(getReferenceImageUrls))];
  if (!urls.length) return new Map();

  const hashes = new Map(urls.map((url) => [url, getUrlHash(url)]));
  const cached = forceRefresh ? [] : await EmbeddingModel.find({
    modelKey: MODEL_KEY,
    urlHash: { $in: [...hashes.values()] },
  }).lean();
  const embeddingByHash = new Map(cached.map((item) => [item.urlHash, item.embedding]));

  for (const url of urls) {
    const urlHash = hashes.get(url);
    if (embeddingByHash.has(urlHash)) continue;
    const { buffer, mimeType } = await fetchReferenceImage(url);
    const embedding = await embedImage(buffer, mimeType);
    try {
      await EmbeddingModel.updateOne(
        { urlHash, modelKey: MODEL_KEY },
        { $set: { referenceUrl: url, embedding } },
        { upsert: true, runValidators: true },
      );
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const cachedAfterRace = await EmbeddingModel.findOne({ urlHash, modelKey: MODEL_KEY }).lean();
      if (!cachedAfterRace) throw error;
      embeddingByHash.set(urlHash, cachedAfterRace.embedding);
      continue;
    }
    embeddingByHash.set(urlHash, embedding);
  }

  return new Map(urls.map((url) => [url, embeddingByHash.get(hashes.get(url))]));
}
