import Link from "next/link";
import { connectDB } from "@/lib/db";
import Species from "@/models/Species";
export const dynamic = "force-dynamic";
export default async function Dashboard(){
  let total=0,published=0,drafts=0,pending=0,recent=[];
  try{await connectDB();[total,published,drafts,pending,recent]=await Promise.all([
    Species.countDocuments(),Species.countDocuments({"system.status":"published"}),
    Species.countDocuments({"system.status":"draft"}),Species.countDocuments({"system.status":"pending"}),
    Species.find().sort({createdAt:-1}).limit(6).lean()
  ])}catch(e){}
  return <main className="content"><h1 className="page-title">Dashboard</h1><p className="muted">Overview of your nature database.</p>
    <div className="cards">{[["Total Plants",total],["Published",published],["Drafts",drafts],["Pending Review",pending]].map(([k,v])=><div className="card" key={k}><div className="muted">{k}</div><div className="stat">{v}</div></div>)}</div>
    <div className="panel"><div className="actions" style={{justifyContent:"space-between",alignItems:"center"}}><h2 className="section-title">Recently Added Records</h2><Link className="btn" href="/admin/species/new">+ Add Record</Link></div>
    <div className="table-wrap"><table className="table"><thead><tr><th>Record ID</th><th>Name</th><th>Scientific Name</th><th>Status</th></tr></thead><tbody>
    {recent.map(p=><tr key={p._id.toString()}><td>{p.identity?.recordId}</td><td>{p.identity?.commonName||p.identity?.commonNameBn}</td><td><i>{p.identity?.scientificName}</i></td><td><span className="status">{p.system?.status}</span></td></tr>)}
    {!recent.length&&<tr><td colSpan="4">No plants added yet.</td></tr>}</tbody></table></div></div>
  </main>;
}
