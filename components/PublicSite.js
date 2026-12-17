import Link from "next/link";
import Image from "next/image";
import logo from "../logo.png";

export function PublicHeader() {
  return <header className="public-header">
    <Link href="/" className="public-brand" aria-label="LifeAtlas home">
      <Image src={logo} alt="LifeAtlas — Explore Every Living Thing" className="public-logo-image" priority />
    </Link>
    <nav className="public-nav" aria-label="Main navigation">
      <Link href="/#categories">Categories</Link>
      <Link href="/#species">Species</Link>
      <Link href="/login" className="public-admin-link">Admin</Link>
    </nav>
  </header>;
}

export function PublicFooter() {
  return <footer className="public-footer"><span>LifeAtlas</span><span>Explore the living world.</span></footer>;
}

export function SpeciesCard({ record, category }) {
  const image = record.media?.coverImage?.secureUrl || record.media?.coverImage?.url || category?.imageUrl;
  const description = record.identity?.shortDescription?.en || "Explore this species record.";
  return <Link className="public-species-card" href={`/species/${record.identity.slug}`}>
    <div className="public-species-image-wrap">
      {image
        ? <img className="public-species-image" src={image} alt={record.identity.commonName || record.identity.scientificName} />
        : <div className="public-image-placeholder">LifeAtlas</div>}
      {category?.name?.en && <span className="public-card-tag">{category.name.en}</span>}
    </div>
    <div className="public-species-copy">
      <h3>{record.identity.commonName || record.identity.commonNameBn || record.identity.scientificName}</h3>
      <p className="public-scientific-name">{record.identity.scientificName}</p>
      <p className="public-card-description">{description}</p>
      <span className="public-card-more">View record <span aria-hidden="true">→</span></span>
    </div>
  </Link>;
}

export function PublicPageFrame({ children }) {
  return <div className="public-site"><PublicHeader />{children}<PublicFooter /></div>;
}
