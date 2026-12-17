import Link from "next/link";
import Image from "next/image";
import logo from "../logo.png";
export default function AdminShell({children,active=""}) {
  return <div className="shell"><aside className="sidebar"><Link href="/" className="admin-brand" aria-label="LifeAtlas public site"><Image src={logo} alt="LifeAtlas — Explore Every Living Thing" className="admin-logo-image" priority /></Link><nav className="nav">
    <Link className={active==="dashboard"?"active":""} href="/admin">Dashboard</Link>
    <Link className={active==="plants"?"active":""} href="/admin/species">Species Management</Link>
    <Link className={active==="add"?"active":""} href="/admin/species/new">Add Record</Link>
    <Link className={active==="categories"?"active":""} href="/admin/categories">Categories</Link>
    <Link href="/admin/settings">Settings</Link>
  </nav></aside><div className="main"><header className="topbar"><strong>Admin Console</strong><form action="/api/auth/logout" method="post"><button className="btn secondary" formAction="/api/auth/logout">Logout</button></form></header>{children}</div></div>;
}
