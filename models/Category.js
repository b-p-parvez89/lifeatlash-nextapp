import mongoose from "mongoose";

const { Schema, models, model } = mongoose;

const categoryName = new Schema({
  en: { type: String, required: true, trim: true },
  bn: { type: String, default: "", trim: true },
  hi: { type: String, default: "", trim: true },
  ar: { type: String, default: "", trim: true },
  es: { type: String, default: "", trim: true },
  fr: { type: String, default: "", trim: true },
  zh: { type: String, default: "", trim: true },
  pt: { type: String, default: "", trim: true },
}, { _id: false });

const CategorySchema = new Schema({
  key: { type: String, trim: true, lowercase: true },
  group: { type: String, enum: ["main", "explore"], default: "main", index: true },
  name: { type: categoryName, required: true },
  imageUrl: { type: String, default: "", trim: true },
  audioUrl: { type: String, default: "", trim: true },
  videoUrl: { type: String, default: "", trim: true },
  imageSourceUrl: { type: String, default: "", trim: true },
  imageCredit: { type: String, default: "", trim: true },
  imageLicense: { type: String, default: "", trim: true },
}, { timestamps: true, versionKey: false, collection: "categories" });

CategorySchema.index({ "name.en": 1 }, { unique: true });
CategorySchema.index({ key: 1 }, { unique: true, sparse: true });

export default models.Category || model("Category", CategorySchema);
