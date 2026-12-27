import mongoose from "mongoose";

const { Schema, models, model } = mongoose;

const AdminUserSchema = new Schema({
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true, versionKey: false, collection: "admins" });

export default models.AdminUser || model("AdminUser", AdminUserSchema);
