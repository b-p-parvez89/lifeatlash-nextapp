import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { handleIdentify } from "../lib/identify-handler.js";
import { MODEL_KEY } from "../lib/image-embedding.js";
import {
  ensureReferenceEmbeddings,
  getUrlHash,
  IdentifyError,
  MAX_IMAGE_BYTES,
} from "../lib/visual-identification.js";

const referenceUrl = "https://images.example.org/species.png";
const species = {
  _id: "species-1",
  identity: { slug: "sample-species", scientificName: "Sample species" },
  taxonomy: { family: "Sampleaceae" },
  media: { coverImage: { url: referenceUrl, resourceType: "image" } },
};

async function createPng() {
  return sharp({
    create: {
      width: 4,
      height: 4,
      channels: 3,
      background: { r: 40, g: 120, b: 80 },
    },
  }).png().toBuffer();
}

function createRequest(bytes, type = "image/png", field = "image") {
  const form = new FormData();
  form.append(field, new File([bytes], "scan.png", { type }));
  return new Request("http://localhost/api/identify", { method: "POST", body: form });
}

function dependencies({ records = [species], scan = [1, 0], references = new Map([[referenceUrl, [1, 0]]]), threshold = 0.8, getThreshold = () => threshold, failOnEmbed = false } = {}) {
  return {
    connectDB: async () => {},
    Species: { find: () => ({ lean: async () => records }) },
    SpeciesVisualEmbedding: {},
    embedImage: async () => {
      if (failOnEmbed) throw new Error("model failed");
      return scan;
    },
    ensureEmbeddings: async () => references,
    getThreshold,
  };
}

test("returns the complete database species object without requiring auth or a session", async () => {
  const request = createRequest(await createPng());
  const response = await handleIdentify(request, dependencies());

  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, species);
});

test("returns the Flutter-compatible empty data wrapper below the threshold", async () => {
  const request = createRequest(await createPng());
  const response = await handleIdentify(request, dependencies({ scan: [-1, 0] }));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: {} });
});

test("returns no match when the database has no published species", async () => {
  const response = await handleIdentify(
    createRequest(await createPng()),
    dependencies({ records: [], references: new Map() }),
  );
  assert.deepEqual(await response.json(), { data: {} });
});

test("reuses a stored reference embedding without downloading or re-embedding it", async () => {
  const cachedVector = [0.25, 0.75];
  const cachedRecord = {
    urlHash: getUrlHash(referenceUrl),
    modelKey: MODEL_KEY,
    embedding: cachedVector,
  };
  let updated = false;
  const EmbeddingModel = {
    find: () => ({ lean: async () => [cachedRecord] }),
    updateOne: async () => { updated = true; },
  };

  const embeddings = await ensureReferenceEmbeddings([species], EmbeddingModel);
  assert.deepEqual(embeddings.get(referenceUrl), cachedVector);
  assert.equal(updated, false);
});

test("rejects a MIME type that is not supported", async () => {
  const response = await handleIdentify(
    createRequest(await createPng(), "image/gif"),
    dependencies(),
  );
  assert.equal(response.status, 400);
});

test("rejects content whose actual image format differs from its MIME type", async () => {
  const response = await handleIdentify(
    createRequest(await createPng(), "image/jpeg"),
    dependencies(),
  );
  assert.equal(response.status, 400);
});

test("requires a calibrated threshold instead of guessing one", async () => {
  const response = await handleIdentify(
    createRequest(await createPng()),
    dependencies({
      getThreshold: () => { throw new IdentifyError("Threshold is not configured.", 503); },
    }),
  );
  assert.equal(response.status, 503);
});

test("rejects images larger than 8 MB", async () => {
  const response = await handleIdentify(
    createRequest(Buffer.alloc(MAX_IMAGE_BYTES + 1)),
    dependencies(),
  );
  assert.equal(response.status, 400);
});

test("rejects invalid image bytes even when the MIME type is supported", async () => {
  const response = await handleIdentify(
    createRequest(Buffer.from("not an image")),
    dependencies(),
  );
  assert.equal(response.status, 400);
});

test("returns an explicit processing error and logs model failures", async () => {
  const originalError = console.error;
  const logCalls = [];
  console.error = (...args) => logCalls.push(args);
  try {
    const response = await handleIdentify(
      createRequest(await createPng()),
      dependencies({ failOnEmbed: true }),
    );
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      success: false,
      message: "Image matching could not be completed.",
    });
    assert.equal(logCalls.length, 1);
  } finally {
    console.error = originalError;
  }
});
