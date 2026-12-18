import path from "node:path";
import { env, pipeline } from "@huggingface/transformers";

export const MODEL_ID = "Xenova/clip-vit-base-patch32";
export const MODEL_REVISION = "6b7c523703ae26e39be4b03774966f8571c7f523";
export const MODEL_DTYPE = "q4";
export const MODEL_KEY = `${MODEL_ID}@${MODEL_REVISION}:${MODEL_DTYPE}`;

env.cacheDir = process.env.TRANSFORMERS_CACHE_DIR || path.join(process.cwd(), ".cache", "transformers");

let extractorPromise;

async function getExtractor() {
  if (!extractorPromise) {
    extractorPromise = pipeline("image-feature-extraction", MODEL_ID, {
      revision: MODEL_REVISION,
      dtype: MODEL_DTYPE,
      cache_dir: env.cacheDir,
    }).catch((error) => {
      extractorPromise = undefined;
      throw error;
    });
  }
  return extractorPromise;
}

export function normalizeEmbedding(values) {
  const magnitude = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0));
  if (!Number.isFinite(magnitude) || magnitude === 0) {
    throw new Error("The image model returned an invalid embedding.");
  }
  return values.map((value) => value / magnitude);
}

export async function embedImage(buffer, mimeType) {
  const extractor = await getExtractor();
  const tensor = await extractor(new Blob([buffer], { type: mimeType }));
  return normalizeEmbedding(Array.from(tensor.data));
}
