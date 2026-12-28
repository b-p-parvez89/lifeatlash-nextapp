import Link from "next/link";
import Image from "next/image";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { connectDB } from "@/lib/db";
import { AdSenseSlot, PublicPageFrame, SpeciesCard } from "@/components/PublicSite";
import { absoluteUrl, escapeJsonLd } from "@/lib/site-config";
import { getLocale, localeAlternates, localizedHref, t } from "@/lib/public-i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  const title = locale === "en" ? "Explore the Living World" : t(locale, "homeTitle");
  const description = t(locale, "homeDescription");
  return {
    title,
    description,
    alternates: localeAlternates("/", locale),
    openGraph: { title, description, url: localizedHref("/", locale) },
  };
}

export default async function HomePage({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  let categories = [];
  let species = [];
  let databaseError = false;
  try {
    await connectDB();
    [categories, species] = await Promise.all([
      Category.find({ key: { $exists: true, $ne: "" } }).select("key group name imageUrl").sort({ group: 1, "name.en": 1 }).lean(),
      Species.find({ "system.status": "published" })
        .select("identity.slug identity.commonName identity.commonNameBn identity.scientificName identity.shortDescription identity.commonNames identity.categoryId translations.identity.commonName translations.identity.shortDescription media.coverImage")
        .sort({ updatedAt: -1 }).limit(8).lean(),
    ]);
  } catch {
    databaseError = true;
  }
  const categoriesById = new Map(categories.map((category) => [String(category._id), category]));

  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "LifeAtlas",
    url: absoluteUrl("/"),
    description: "Discover plants, animals and biodiversity with source-linked species records.",
    publisher: {
      "@type": "Organization",
      name: "LifeAtlas",
      url: absoluteUrl("/"),
    },
  };

  return <PublicPageFrame locale={locale}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: escapeJsonLd(structuredData) }} />
    <main>
      <section className="public-hero">
        <div className="public-hero-copy">
          <span className="public-eyebrow">{t(locale, "homeEyebrow")}</span>
          <h1>{t(locale, "homeTitle")}</h1>
          <p>{t(locale, "homeDescription")}</p>
          <form className="public-search-form public-home-search" action="/species" method="get" role="search">
            {locale !== "en" && <input type="hidden" name="lang" value={locale} />}
            <label className="visually-hidden" htmlFor="home-species-search">{t(locale, "searchPlaceholder")}</label>
            <input id="home-species-search" type="search" name="q" maxLength={80} placeholder={t(locale, "searchPlaceholder")} />
            <button type="submit">{t(locale, "searchButton")}</button>
          </form>
          <Link className="public-primary-button" href={localizedHref("/#categories", locale)}>{t(locale, "homeCta")} <span aria-hidden="true">↓</span></Link>
        </div>
        <div className="public-hero-art" aria-hidden="true">
          <div className="hero-photo-frame">
            <Image src="/hero-seedling.jpg" alt="" width={360} height={270} preload className="hero-seedling-photo" />
            <span className="hero-art-caption">{t(locale, "homeArtCaption")}</span>
          </div>
        </div>
      </section>

      <section className="public-section" id="categories">
        <div className="public-section-heading">
          <div><span className="public-eyebrow">{t(locale, "startExploring")}</span><h2>{t(locale, "browseCategories")}</h2></div>
          <span className="public-section-note">{t(locale, "categorySubtitle")}</span>
        </div>
        {databaseError ? <p className="public-empty">{t(locale, "catalogueUnavailable")}</p> : categories.length ?
          <div className="public-category-grid">{categories.map((category) => <Link className="public-category-card" key={String(category._id)} href={localizedHref(`/categories/${category.key}`, locale)}>
            {category.imageUrl
              ? <img src={category.imageUrl} alt="" className="public-category-image" />
              : <div className="public-category-image public-category-placeholder" aria-hidden="true">✦</div>}
            <div className="public-category-copy">
              <span className="public-card-tag plain-tag">{category.group === "explore" ? t(locale, "explore") : t(locale, "mainCategory")}</span>
              <h3>{category.name?.[locale] || category.name?.en}</h3>
              <span className="public-card-more">{t(locale, "explore")} <span aria-hidden="true">→</span></span>
            </div>
          </Link>)}</div>
          : <p className="public-empty">{t(locale, "categoriesPreparing")}</p>}
      </section>

      <section className="public-section species-section" id="species">
        <div className="public-section-heading">
          <div><span className="public-eyebrow">{t(locale, "speciesEyebrow")}</span><h2>{t(locale, "speciesTitle")}</h2></div>
          <Link className="public-card-more" href={localizedHref("/species", locale)}>{t(locale, "browseAllSpecies")} <span aria-hidden="true">→</span></Link>
        </div>
        <AdSenseSlot />
        {species.length ? <div className="public-species-grid">{species.map((record) => <SpeciesCard key={String(record._id)} record={record} category={categoriesById.get(String(record.identity?.categoryId))} locale={locale} />)}</div>
          : <p className="public-empty">{t(locale, "speciesPreparing")}</p>}
      </section>
    </main>
  </PublicPageFrame>;
}
