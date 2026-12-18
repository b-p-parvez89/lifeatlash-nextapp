import {
  IdentifyError,
  MAX_IMAGE_BYTES,
  ensureReferenceEmbeddings,
  findBestSpeciesMatch,
  getSimilarityThreshold,
  validateImageBuffer,
} from "./visual-identification.js";

const MAX_MULTIPART_BYTES = MAX_IMAGE_BYTES + 64 * 1024;
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

async function readBoundedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new IdentifyError("The multipart upload could not be read.");

  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_MULTIPART_BYTES) {
      await reader.cancel().catch(() => {});
      throw new IdentifyError("Image must be no larger than 8 MB.");
    }
    chunks.push(Buffer.from(value));
  }

  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, {
    method: "POST",
    headers,
    body: Buffer.concat(chunks, size),
  });
}

export async function handleIdentify(request, dependencies) {
  const {
    connectDB,
    Species,
    SpeciesVisualEmbedding,
    embedImage,
    ensureEmbeddings = ensureReferenceEmbeddings,
    getThreshold = getSimilarityThreshold,
  } = dependencies;

  try {
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data;")) {
      throw new IdentifyError("Send the scan as multipart/form-data with an image field.");
    }

    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > MAX_MULTIPART_BYTES) {
      throw new IdentifyError("Image must be no larger than 8 MB.");
    }

    let formData;
    try {
      const boundedRequest = await readBoundedBody(request);
      formData = await boundedRequest.formData();
    } catch (error) {
      if (error instanceof IdentifyError) throw error;
      throw new IdentifyError("The multipart upload could not be read.");
    }

    const files = formData.getAll("image");
    const file = files.length === 1 ? files[0] : null;
    if (!(file instanceof File)) {
      throw new IdentifyError("Include exactly one image file in the 'image' field.");
    }
    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      throw new IdentifyError("Image must be non-empty and no larger than 8 MB.");
    }
    const mimeType = file.type.toLowerCase();
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new IdentifyError("Supported image types are JPEG, PNG, WebP, and AVIF.");
    }

    const threshold = getThreshold();
    const scanBuffer = Buffer.from(await file.arrayBuffer());
    await validateImageBuffer(scanBuffer, mimeType);
    const scanEmbedding = await embedImage(scanBuffer, mimeType);

    await connectDB();
    const speciesRecords = await Species.find({ "system.status": "published" }).lean();
    const referenceEmbeddings = await ensureEmbeddings(speciesRecords, SpeciesVisualEmbedding);
    const match = findBestSpeciesMatch(speciesRecords, referenceEmbeddings, scanEmbedding, threshold);

    if (!match) return Response.json({ data: {} });
    return Response.json({ success: true, data: match });
  } catch (error) {
    if (error instanceof IdentifyError) {
      return Response.json({ success: false, message: error.message }, { status: error.status });
    }
    console.error("[identify] visual matching failed", {
      name: error?.name || "Error",
      message: error?.message || "Unknown error",
    });
    return Response.json(
      { success: false, message: "Image matching could not be completed." },
      { status: 500 },
    );
  }
}
