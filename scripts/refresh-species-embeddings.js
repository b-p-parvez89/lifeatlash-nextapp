import mongoose from "mongoose";
import { connectDB } from "../lib/db.js";
import Species from "../models/Species.js";
import SpeciesVisualEmbedding from "../models/SpeciesVisualEmbedding.js";
import { getReferenceImageUrls, ensureReferenceEmbeddings } from "../lib/visual-identification.js";

try {
  await connectDB();
  await SpeciesVisualEmbedding.init();
  const speciesRecords = await Species.find({ "system.status": "published" }).lean();
  const recordsWithImages = speciesRecords.filter((record) => getReferenceImageUrls(record).length > 0);
  const forceRefresh = process.argv.includes("--force");
  const embeddings = await ensureReferenceEmbeddings(recordsWithImages, SpeciesVisualEmbedding, { forceRefresh });
  console.log(`Prepared ${embeddings.size} reference image embeddings for ${recordsWithImages.length} published species.`);
} catch (error) {
  console.error("Could not prepare species image embeddings:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
