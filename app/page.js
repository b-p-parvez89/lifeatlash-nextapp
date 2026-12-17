import Link from "next/link";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { connectDB } from "@/lib/db";
import { PublicPageFrame, SpeciesCard } from "@/components/PublicSite";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Explore the Living World",
  description: "Discover plants, animals and the biodiversity around us.",
};

export default async function HomePage() {
  let categories = [];
  let species = [];
  let databaseError = false;
  try {
    await connectDB();
    [categories, species] = await Promise.all([
      Category.find({ key: { $exists: true, $ne: "" } }).sort({ group: 1, "name.en": 1 }).lean(),
      Species.find({ "system.status": "published" }).sort({ updatedAt: -1 }).limit(8).lean(),
    ]);
  } catch {
    databaseError = true;
  }
  const categoriesById = new Map(categories.map((category) => [String(category._id), category]));

  return <PublicPageFrame>
    <main>
      <section className="public-hero">
        <div className="public-hero-copy">
          <span className="public-eyebrow">A field guide to life on Earth</span>
          <h1>Meet the living world, one species at a time.</h1>
          <p>Explore clear, source-linked records about plants, animals and the biodiversity around us.</p>
          <Link className="public-primary-button" href="#categories">Explore categories <span aria-hidden="true">↓</span></Link>
        </div>
        <div className="public-hero-art" aria-hidden="true">
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-plant">✦</div><span className="hero-dot dot-one" /><span className="hero-dot dot-two" /><span className="hero-dot dot-three" />
          <span className="hero-art-caption">Our planet is full of life</span>
        </div>
      </section>

      <section className="public-section" id="categories">
        <div className="public-section-heading">
          <div><span className="public-eyebrow">Start exploring</span><h2>Browse by category</h2></div>
          <span className="public-section-note">Main groups and special topics</span>
        </div>
        {databaseError ? <p className="public-empty">The catalogue is temporarily unavailable. Please try again soon.</p> : categories.length ?
          <div className="public-category-grid">{categories.map((category) => <Link className="public-category-card" key={String(category._id)} href={`/categories/${category.key}`}>
            {category.imageUrl
              ? <img src={category.imageUrl} alt="" className="public-category-image" />
              : <div className="public-category-image public-category-placeholder" aria-hidden="true">✦</div>}
            <div className="public-category-copy">
              <span className="public-card-tag plain-tag">{category.group === "explore" ? "Explore" : "Main category"}</span>
              <h3>{category.name?.en}</h3>
              {category.name?.bn && <p lang="bn">{category.name.bn}</p>}
              <span className="public-card-more">Explore <span aria-hidden="true">→</span></span>
            </div>
          </Link>)}</div>
          : <p className="public-empty">Categories are being prepared.</p>}
      </section>

      <section className="public-section species-section" id="species">
        <div className="public-section-heading">
          <div><span className="public-eyebrow">In the atlas</span><h2>Species to discover</h2></div>
          <span className="public-section-note">Source-linked records</span>
        </div>
        {species.length ? <div className="public-species-grid">{species.map((record) => <SpeciesCard key={String(record._id)} record={record} category={categoriesById.get(String(record.identity?.categoryId))} />)}</div>
          : <p className="public-empty">New species records will appear here soon.</p>}
      </section>
    </main>
  </PublicPageFrame>;
}
