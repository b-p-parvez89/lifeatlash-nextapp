import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import Species from "@/models/Species";
import PlantEditor from "@/components/PlantEditor";
export const dynamic="force-dynamic";
export default async function EditSpecies({params}) {
 const {id}=await params; await connectDB(); const item=await Species.findById(id).lean(); if(!item) notFound();
 const data=JSON.parse(JSON.stringify(item)); delete data._id; delete data.createdAt; delete data.updatedAt;
 return <main className="content"><h1 className="page-title">Edit Species Record</h1><p className="muted">{item.identity?.recordId} · {item.identity?.commonName}</p><PlantEditor initialData={data} id={id}/></main>;
}
