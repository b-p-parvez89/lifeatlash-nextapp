import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { PublicPageFrame, SpeciesCard } from "@/components/PublicSite";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { key } = await params;
  await connectDB();
  const category = await Category.findOne({ key }).lean();
  return { title: category?.name?.en || "Category" };
}

export default async function CategoryPage({ params }) {
  const { key } = await params;
  await connectDB();
  const category = await Category.findOne({ key }).lean();
  if (!category) notFound();
  const records = await Species.find({
    "identity.categoryId": category._id,
    "system.status": "published",
  }).sort({ "identity.commonName": 1 }).lean();

  return <PublicPageFrame>
    <main className="public-content">
      <Link className="public-back-link" href="/">← All categories</Link>
      <section className="public-category-hero">
        {category.imageUrl
          ? <img src={category.imageUrl} alt="" className="public-category-hero-image" />
          : <div className="public-category-hero-image public-category-placeholder" aria-hidden="true">✦</div>}
        <div className="public-category-hero-copy">
          <span className="public-eyebrow">{category.group === "explore" ? "Explore" : "Main category"}</span>
          <h1>{category.name?.en}</h1>
          {category.name?.bn && <p lang="bn">{category.name.bn}</p>}
          <span className="public-section-note">{records.length} published {records.length === 1 ? "record" : "records"}</span>
        </div>
      </section>
      <section className="public-section category-records-section">
        <div className="public-section-heading"><div><span className="public-eyebrow">The collection</span><h2>Explore {category.name?.en}</h2></div></div>
        {records.length
          ? <div className="public-species-grid">{records.map((record) => <SpeciesCard key={String(record._id)} record={record} category={category} />)}</div>
          : <p className="public-empty">There are no published records in this category yet.</p>}
      </section>
    </main>
  </PublicPageFrame>;
}
