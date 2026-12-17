import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Species from "@/models/Species";
import { getSession } from "@/lib/auth";

function validationDetails(error) {
  if (error?.errors) return Object.fromEntries(Object.entries(error.errors).map(([path, detail]) => [path, detail.message]));
  if (error?.path) return { [error.path]: error.message };
  return {};
}
export async function GET(_req,{params}) {
  if (!(await getSession())) return NextResponse.json({success:false,message:"Unauthorized"},{status:401});
  await connectDB(); const {id}=await params;
  if(!mongoose.isValidObjectId(id)) return NextResponse.json({success:false,message:"Invalid ID"},{status:400});
  const item=await Species.findById(id).lean();
  if(!item) return NextResponse.json({success:false,message:"Not found"},{status:404});
  return NextResponse.json({success:true,data:item});
}
export async function PATCH(req,{params}) {
  try {
    if(!(await getSession())) return NextResponse.json({success:false,message:"Unauthorized"},{status:401});
    await connectDB(); const {id}=await params;
    if(!mongoose.isValidObjectId(id)) return NextResponse.json({success:false,message:"Invalid ID"},{status:400});
    const body=await req.json(); delete body._id; delete body.createdAt; delete body.updatedAt;
    const item=await Species.findByIdAndUpdate(id,body,{new:true,runValidators:true});
    if(!item) return NextResponse.json({success:false,message:"Not found"},{status:404});
    return NextResponse.json({success:true,data:item});
  } catch(error) {
    return NextResponse.json({success:false,message:error.message,fieldErrors:validationDetails(error)},{status:400});
  }
}
export async function DELETE(_req,{params}) {
  if(!(await getSession())) return NextResponse.json({success:false,message:"Unauthorized"},{status:401});
  await connectDB(); const {id}=await params;
  if(!mongoose.isValidObjectId(id)) return NextResponse.json({success:false,message:"Invalid ID"},{status:400});
  await Species.findByIdAndDelete(id);
  return NextResponse.json({success:true,message:"Deleted"});
}
