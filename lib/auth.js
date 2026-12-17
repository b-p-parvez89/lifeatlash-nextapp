import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const key = () => new TextEncoder().encode(process.env.JWT_SECRET || "");
export async function createSession(email) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }
  const token = await new SignJWT({ email, role: "admin" })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("8h").sign(key());
  const jar = await cookies();
  jar.set("lifeatlas_admin", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 });
}
export async function getSession() {
  const jar = await cookies();
  const token = jar.get("lifeatlas_admin")?.value;
  if (!token) return null;
  try { return (await jwtVerify(token, key())).payload; } catch { return null; }
}
export async function destroySession() {
  const jar = await cookies();
  jar.set("lifeatlas_admin", "", { httpOnly: true, path: "/", maxAge: 0 });
}
