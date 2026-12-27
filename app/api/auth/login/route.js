import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import AdminUser from "@/models/AdminUser";
import { createSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";

export async function POST(request) {
  try {
    let credentials;
    try {
      credentials = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: "Invalid login request" }, { status: 400 });
    }

    const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
    const password = typeof credentials?.password === "string" ? credentials.password : "";
    if (!email || !password) {
      return NextResponse.json({ success: false, message: "Email and password are required" }, { status: 400 });
    }

    await connectDB();
    let admin = await AdminUser.findOne({ email }).select("+passwordHash");

    if (!admin) {
      const bootstrapEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
      const bootstrapPassword = process.env.ADMIN_PASSWORD || "";
      const validBootstrapPassword = bootstrapPassword.startsWith("$2")
        ? await bcrypt.compare(password, bootstrapPassword)
        : password === bootstrapPassword;

      if (!bootstrapEmail || email !== bootstrapEmail || !validBootstrapPassword) {
        return NextResponse.json({ success: false, message: "Invalid login details" }, { status: 401 });
      }

      try {
        admin = await AdminUser.create({
          email,
          passwordHash: await bcrypt.hash(password, 12),
        });
      } catch (error) {
        if (error?.code !== 11000) throw error;
        admin = await AdminUser.findOne({ email }).select("+passwordHash");
      }
    }

    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return NextResponse.json({ success: false, message: "Invalid login details" }, { status: 401 });
    }
    await createSession(admin.email);
    return NextResponse.json({ success: true, message: "Login successful" });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
