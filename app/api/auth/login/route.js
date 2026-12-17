import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createSession } from "@/lib/auth";

export async function POST(request) {
  try {
    const { email, password } = await request.json();
    const adminEmail = process.env.ADMIN_EMAIL;
    const stored = process.env.ADMIN_PASSWORD || "";
    const validPassword = stored.startsWith("$2")
      ? await bcrypt.compare(password || "", stored)
      : password === stored;
    if (!adminEmail || email !== adminEmail || !validPassword) {
      return NextResponse.json({ success: false, message: "Invalid login details" }, { status: 401 });
    }
    await createSession(email);
    return NextResponse.json({ success: true, message: "Login successful" });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
