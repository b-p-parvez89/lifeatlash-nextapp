import mongoose from "mongoose";

const { Schema, models, model } = mongoose;

const SpeciesVisualEmbeddingSchema = new Schema({
  urlHash: { type: String, required: true },
  modelKey: { type: String, required: true },
  referenceUrl: { type: String, required: true },
  embedding: { type: [Number], required: true },
}, { timestamps: true, versionKey: false, collection: "species_visual_embeddings" });

SpeciesVisualEmbeddingSchema.index({ urlHash: 1, modelKey: 1 }, { unique: true });

export default models.SpeciesVisualEmbedding || model("SpeciesVisualEmbedding", SpeciesVisualEmbeddingSchema);
