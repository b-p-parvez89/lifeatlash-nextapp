import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import Species from "@/models/Species";
import { getSession } from "@/lib/auth";

function validationDetails(error) {
  if (error?.errors) return Object.fromEntries(Object.entries(error.errors).map(([path, detail]) => [path, detail.message]));
  if (error?.path) return { [error.path]: error.message };
  return {};
}

export async function GET(request) {
  try {
    if (!(await getSession())) return NextResponse.json({success:false,message:"Unauthorized"},{status:401});
    await connectDB();
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 20)));
    const q = searchParams.get("q"), group = searchParams.get("group"), status = searchParams.get("status");
    const filter = {};
    if (group) filter["identity.organismGroup"] = group;
    if (status) filter["system.status"] = status;
    if (q) filter.$or = [
      { "identity.commonName": { $regex: q, $options: "i" } },
      { "identity.commonNameBn": { $regex: q, $options: "i" } },
      { "identity.scientificName": { $regex: q, $options: "i" } },
      { "identity.recordId": { $regex: q, $options: "i" } }
    ];
    const [items,total] = await Promise.all([
      Species.find(filter).sort({updatedAt:-1}).skip((page-1)*limit).limit(limit).lean(),
      Species.countDocuments(filter)
    ]);
    return NextResponse.json({success:true,data:items,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  } catch(e) { return NextResponse.json({success:false,message:e.message},{status:500}); }
}
export async function POST(request) {
  try {
    if (!(await getSession())) return NextResponse.json({success:false,message:"Unauthorized"},{status:401});
    await connectDB();
    const doc = await Species.create(await request.json());
    return NextResponse.json({success:true,data:doc},{status:201});
  } catch(e) { return NextResponse.json({success:false,message:e.message,fieldErrors:validationDetails(e)},{status:400}); }
}
