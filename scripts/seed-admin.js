import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { connectDB } from "../lib/db.js";
import AdminUser from "../models/AdminUser.js";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";
const bcryptHashPattern = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;

if (!email || !email.includes("@") || /\s/.test(email)) {
  throw new Error("Set a valid ADMIN_EMAIL before seeding the admin account.");
}
if (!bcryptHashPattern.test(password) && password.length < 12) {
  throw new Error("Set ADMIN_PASSWORD to at least 12 characters before seeding the admin account.");
}

try {
  await connectDB();
  const passwordHash = bcryptHashPattern.test(password) ? password : await bcrypt.hash(password, 12);
  await AdminUser.findOneAndUpdate(
    { email },
    { $set: { passwordHash } },
    { upsert: true, new: true, runValidators: true },
  );
  console.log(`Admin account seeded for ${email}.`);
} catch (error) {
  console.error("Could not seed the admin account:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
