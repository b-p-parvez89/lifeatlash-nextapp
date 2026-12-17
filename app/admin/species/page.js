import Link from "next/link";
import { connectDB } from "@/lib/db";
import Species from "@/models/Species";
export const dynamic="force-dynamic";
export default async function SpeciesPage({searchParams}){
 const sp=await searchParams; const q=sp?.q||""; let rows=[];
 try{await connectDB();const f=q?{$or:[{"identity.commonName":{$regex:q,$options:"i"}},{"identity.commonNameBn":{$regex:q,$options:"i"}},{"identity.scientificName":{$regex:q,$options:"i"}},{"identity.recordId":{$regex:q,$options:"i"}}]}:{};rows=await Species.find(f).sort({updatedAt:-1}).limit(100).lean()}catch(e){}
 return <main className="content"><div className="actions" style={{justifyContent:"space-between",alignItems:"center"}}><div><h1 className="page-title">Species Management</h1><p className="muted">Plants, animals, fungi and all organism groups.</p></div><Link className="btn" href="/admin/species/new">+ Add Record</Link></div>
 <form className="panel" style={{display:"flex",gap:10,margin:"20px 0"}}><input name="q" defaultValue={q} placeholder="Search common name, scientific name or ID..." style={{flex:1,border:"1px solid #d9e2da",borderRadius:8,padding:11}}/><button className="btn">Search</button></form>
 <div className="panel table-wrap"><table className="table"><thead><tr><th>Record ID</th><th>Name</th><th>Scientific Name</th><th>Group</th><th>Status</th><th>Action</th></tr></thead><tbody>
 {rows.map(x=><tr key={x._id.toString()}><td>{x.identity?.recordId}</td><td>{x.identity?.commonName||x.identity?.commonNameBn}</td><td><i>{x.identity?.scientificName}</i></td><td>{x.identity?.organismGroup}</td><td><span className="status">{x.system?.status}</span></td><td><Link className="btn secondary" href={`/admin/species/${x._id}`}>Edit</Link></td></tr>)}
 {!rows.length&&<tr><td colSpan="6">No records yet.</td></tr>}</tbody></table></div></main>;
}
