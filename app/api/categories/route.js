import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import Category from "@/models/Category";

const languages = ["en", "bn", "hi", "ar", "es", "fr", "zh", "pt"];

function cleanCategory(body) {
  const name = Object.fromEntries(languages.map((language) => [
    language,
    typeof body?.name?.[language] === "string" ? body.name[language].trim() : "",
  ]));
  return {
    name,
    group: body?.group === "explore" ? "explore" : "main",
    imageUrl: typeof body?.imageUrl === "string" ? body.imageUrl.trim() : "",
    audioUrl: typeof body?.audioUrl === "string" ? body.audioUrl.trim() : "",
    videoUrl: typeof body?.videoUrl === "string" ? body.videoUrl.trim() : "",
    imageSourceUrl: typeof body?.imageSourceUrl === "string" ? body.imageSourceUrl.trim() : "",
    imageCredit: typeof body?.imageCredit === "string" ? body.imageCredit.trim() : "",
    imageLicense: typeof body?.imageLicense === "string" ? body.imageLicense.trim() : "",
  };
}

export async function GET() {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    await connectDB();
    const categories = await Category.find().sort({ group: 1, "name.en": 1 }).lean();
    return NextResponse.json({ categories });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const data = cleanCategory(await request.json());
    const missingLanguages = languages.filter((language) => !data.name[language]);
    if (missingLanguages.length) return NextResponse.json({ message: `Category names are required for: ${missingLanguages.join(", ")}.` }, { status: 400 });
    if (!isHttpUrl(data.imageUrl)) return NextResponse.json({ message: "A valid category image URL is required." }, { status: 400 });
    await connectDB();
    const category = await Category.create(data);
    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 400;
    return NextResponse.json({ message: error.code === 11000 ? "That English category name already exists." : error.message }, { status });
  }
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}
