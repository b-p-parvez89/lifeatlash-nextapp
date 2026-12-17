import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import Category from "@/models/Category";
import Species from "@/models/Species";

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

export async function GET(_request, { params }) {
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ message: "Invalid category ID." }, { status: 400 });
  try {
    await connectDB();
    const category = await Category.findById(id).lean();
    if (!category) return NextResponse.json({ message: "Category not found." }, { status: 404 });
    return NextResponse.json({ category });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ message: "Invalid category ID." }, { status: 400 });
    const data = cleanCategory(await request.json());
    const missingLanguages = languages.filter((language) => !data.name[language]);
    if (missingLanguages.length) return NextResponse.json({ message: `Category names are required for: ${missingLanguages.join(", ")}.` }, { status: 400 });
    if (!isHttpUrl(data.imageUrl)) return NextResponse.json({ message: "A valid category image URL is required." }, { status: 400 });
    await connectDB();
    const category = await Category.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    if (!category) return NextResponse.json({ message: "Category not found." }, { status: 404 });
    await Species.updateMany({ "identity.categoryId": id }, { $set: { "identity.categoryName": data.name.en } });
    return NextResponse.json({ category });
  } catch (error) {
    const status = error.code === 11000 ? 409 : 400;
    return NextResponse.json({ message: error.code === 11000 ? "That English category name already exists." : error.message }, { status });
  }
}

export async function DELETE(request, { params }) {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ message: "Invalid category ID." }, { status: 400 });
    await connectDB();
    const recordsUsingCategory = await Species.countDocuments({ "identity.categoryId": id });
    if (recordsUsingCategory) {
      return NextResponse.json({ message: `This category is used by ${recordsUsingCategory} species record(s). Reassign those records before deleting it.` }, { status: 409 });
    }
    const category = await Category.findByIdAndDelete(id);
    if (!category) return NextResponse.json({ message: "Category not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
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
