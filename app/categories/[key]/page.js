import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { AdSenseSlot, PublicPageFrame, SpeciesCard } from "@/components/PublicSite";
import { absoluteUrl, escapeJsonLd } from "@/lib/site-config";
import { getLocale, localeAlternates, localizedHref, t } from "@/lib/public-i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params, searchParams }) {
  const { key } = await params;
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  await connectDB();
  const category = await Category.findOne({ key }).lean();
  const title = category?.name?.[locale] || category?.name?.en || t(locale, "browseCategories");
  const description = category
    ? t(locale, "categoryMetaDescription").replace("{name}", title)
    : t(locale, "browseCategories");
  return {
    title,
    description,
    alternates: localeAlternates(`/categories/${key}`, locale),
    openGraph: { type: "website", title, description, url: localizedHref(`/categories/${key}`, locale), images: category?.imageUrl ? [category.imageUrl] : undefined },
    twitter: { card: category?.imageUrl ? "summary_large_image" : "summary", title, description, images: category?.imageUrl ? [category.imageUrl] : undefined },
  };
}

export default async function CategoryPage({ params, searchParams }) {
  const { key } = await params;
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  await connectDB();
  const category = await Category.findOne({ key }).lean();
  if (!category) notFound();
  const records = await Species.find({
    "identity.categoryId": category._id,
    "system.status": "published",
  }).select("identity.slug identity.commonName identity.commonNameBn identity.scientificName identity.shortDescription identity.commonNames identity.categoryId translations.identity.commonName translations.identity.shortDescription media.coverImage")
    .sort({ "identity.commonName": 1 }).lean();

  const categoryName = category.name?.[locale] || category.name?.en;
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "LifeAtlas", item: absoluteUrl(localizedHref("/", locale)) },
      { "@type": "ListItem", position: 2, name: categoryName, item: absoluteUrl(localizedHref(`/categories/${key}`, locale)) },
    ],
  };
  return <PublicPageFrame locale={locale}>
    <main className="public-content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: escapeJsonLd(breadcrumbs) }} />
      <Link className="public-back-link" href={localizedHref("/", locale)}>← {t(locale, "allCategories")}</Link>
      <section className="public-category-hero">
        {category.imageUrl
          ? <img src={category.imageUrl} alt="" className="public-category-hero-image" fetchPriority="high" />
          : <div className="public-category-hero-image public-category-placeholder" aria-hidden="true">✦</div>}
        <div className="public-category-hero-copy">
          <span className="public-eyebrow">{category.group === "explore" ? t(locale, "exploreCategory") : t(locale, "mainCategory")}</span>
          <h1>{categoryName}</h1>
          {category.name?.bn && locale !== "bn" && <p lang="bn">{category.name.bn}</p>}
          <span className="public-section-note">{records.length} {records.length === 1 ? t(locale, "publishedRecord") : t(locale, "publishedRecords")}</span>
        </div>
      </section>
      <section className="public-section category-records-section">
        <div className="public-section-heading"><div><span className="public-eyebrow">{t(locale, "collection")}</span><h2>{t(locale, "exploreCategory")} {categoryName}</h2></div></div>
        <AdSenseSlot />
        {records.length
          ? <div className="public-species-grid">{records.map((record) => <SpeciesCard key={String(record._id)} record={record} category={category} locale={locale} />)}</div>
          : <p className="public-empty">{t(locale, "noCategorySpecies")}</p>}
      </section>
    </main>
  </PublicPageFrame>;
}
