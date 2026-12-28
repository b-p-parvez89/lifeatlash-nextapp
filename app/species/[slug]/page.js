import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { AdSenseSlot, PublicPageFrame, SpeciesCard } from "@/components/PublicSite";
import { absoluteUrl, escapeJsonLd } from "@/lib/site-config";
import { getLocale, localeAlternates, localizedHref, localizedValue, speciesValue, t } from "@/lib/public-i18n";

export const dynamic = "force-dynamic";

function getSpeciesCanonical(record, slug, locale) {
  return locale === "en" && record.seo?.canonicalUrl
    ? record.seo.canonicalUrl
    : localizedHref(`/species/${slug}`, locale);
}

export async function generateMetadata({ params, searchParams }) {
  const { slug } = await params;
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  await connectDB();
  const record = await Species.findOne({ "identity.slug": slug, "system.status": "published" }).lean();
  if (!record) return { title: "Species" };
  const title = speciesValue(record, "seo.metaTitle", locale)
    || speciesValue(record, "identity.commonName", locale)
    || record.identity?.scientificName;
  const description = speciesValue(record, "seo.metaDescription", locale)
    || speciesValue(record, "identity.shortDescription", locale)
    || t(locale, "speciesMetaFallback").replace("{name}", title);
  const image = record.seo?.ogImage || record.media?.coverImage?.secureUrl || record.media?.coverImage?.url;
  const canonical = getSpeciesCanonical(record, slug, locale);
  return {
    title,
    description,
    keywords: record.seo?.metaKeywords?.length ? record.seo.metaKeywords : undefined,
    alternates: { ...localeAlternates(`/species/${slug}`, locale), canonical },
    robots: record.seo?.seoIndex === false ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: "article",
      title,
      description,
      url: canonical,
      images: image ? [{ url: image, alt: record.identity?.commonName || record.identity?.scientificName }] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title,
      description,
      images: image ? [image] : undefined,
    },
  };
}

function FactList({ entries, locale }) {
  const visibleEntries = entries.filter(([, value]) => hasContent(value));
  if (!visibleEntries.length) return null;
  return <dl className="public-facts-grid">{visibleEntries.map(([label, value]) => (
    <div className="public-fact" key={label}>
      <dt>{label}</dt>
      <dd>{Array.isArray(value)
        ? value.filter(hasContent).map((item) => localizedValue(item, locale) || item).join(", ")
        : localizedValue(value, locale) || value}</dd>
    </div>
  ))}</dl>;
}

function hasContent(value) {
  if (value === null || value === undefined || value === false) return false;
  if (typeof value === "string") return value.trim() !== "" && value !== "unknown";
  if (Array.isArray(value)) return value.some(hasContent);
  if (typeof value === "object") return Object.values(value).some(hasContent);
  return true;
}

function LocalizedText({ value, locale }) {
  const text = localizedValue(value, locale);
  if (!text) return null;
  return <p className="public-record-description">{text}</p>;
}

export default async function SpeciesDetailPage({ params, searchParams }) {
  const { slug } = await params;
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  await connectDB();
  const record = await Species.findOne({ "identity.slug": slug, "system.status": "published" }).lean();
  if (!record) notFound();
  const category = record.identity?.categoryId ? await Category.findById(record.identity.categoryId).lean() : null;
  const relatedRecords = category
    ? await Species.find({
      "identity.categoryId": category._id,
      "identity.slug": { $ne: slug },
      "system.status": "published",
    }).sort({ "system.isFeatured": -1, "identity.commonName": 1 }).limit(4).lean()
    : [];
  const image = record.media?.coverImage?.secureUrl || record.media?.coverImage?.url || category?.imageUrl;
  const description = record.identity?.shortDescription || {};
  const localizedDescription = speciesValue(record, "identity.shortDescription", locale);
  const taxonomy = record.taxonomy || {};
  const sources = record.verification?.sources || [];
  const media = record.media || {};
  const coverMediaUrl = media.coverImage?.secureUrl || media.coverImage?.url || "";
  const imageMedia = [...(media.images || []), ...(media.gallery || []), ...(media.habitatImages || []), ...(media.anatomyImages || []), ...(media.lifeStageImages || []), ...(media.externalMedia || [])]
    .filter((item) => item?.resourceType === "image" && (item.secureUrl || item.url))
    .filter((item) => (item.secureUrl || item.url) !== coverMediaUrl)
    .filter((item, index, list) => list.findIndex((candidate) => (candidate.secureUrl || candidate.url) === (item.secureUrl || item.url)) === index);
  const videoMedia = (media.videos || []).filter((item) => item?.secureUrl || item?.url);
  const audioMedia = (media.audios || []).filter((item) => item?.secureUrl || item?.url);
  const commonName = speciesValue(record, "identity.commonName", locale) || record.identity?.commonNameBn || record.identity?.scientificName;
  const categoryName = category?.name?.[locale] || category?.name?.en;
  const canonical = getSpeciesCanonical(record, slug, locale);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Taxon",
    name: commonName,
    scientificName: record.identity?.scientificName,
    taxonRank: "Species",
    description: record.seo?.metaDescription || localizedDescription || undefined,
    image: image || undefined,
    url: absoluteUrl(canonical),
    identifier: record.identity?.recordId || undefined,
    sameAs: sources.map((source) => source.url).filter(Boolean),
  };
  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "LifeAtlas", item: absoluteUrl(localizedHref("/", locale)) },
    ...(category?.key ? [{
      "@type": "ListItem",
      position: 2,
      name: categoryName,
      item: absoluteUrl(localizedHref(`/categories/${category.key}`, locale)),
    }] : []),
    {
      "@type": "ListItem",
      position: category?.key ? 3 : 2,
      name: commonName,
      item: absoluteUrl(canonical),
    },
  ];
  const breadcrumbData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: breadcrumbItems,
  };

  return <PublicPageFrame locale={locale}>
    <main className="public-content">
      <Link className="public-back-link" href={category?.key ? localizedHref(`/categories/${category.key}`, locale) : localizedHref("/", locale)}>← {categoryName || t(locale, "allCategories")}</Link>
      {record.seo?.structuredDataEnabled !== false && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: escapeJsonLd(structuredData) }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: escapeJsonLd(breadcrumbData) }} />
      <AdSenseSlot />
      <article className="public-record">
        <header className="public-record-header">
          <div className="public-record-title">
            {categoryName && <span className="public-card-tag plain-tag">{categoryName}</span>}
            <h1>{commonName}</h1>
            {record.identity?.commonNameBn && locale !== "bn" && <p className="public-bengali-name" lang="bn">{record.identity.commonNameBn}</p>}
            <p className="public-record-scientific"><i>{record.identity?.scientificName}</i></p>
          </div>
          {image && <div className="public-record-cover">
            <img className="public-record-image" src={image} alt={commonName} fetchPriority="high" />
            {(media.coverImage?.credit || media.coverImage?.license || media.coverImage?.sourceUrl) && <small>
              {[media.coverImage.credit, media.coverImage.license].filter(Boolean).join(" · ")} {media.coverImage.sourceUrl && <a href={media.coverImage.sourceUrl} target="_blank" rel="noreferrer">{t(locale, "photoSource")}</a>}
            </small>}
          </div>}
        </header>

        {hasContent(description) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "overview")}</span>
          <LocalizedText value={localizedDescription} locale={locale} />
        </section>}

        {hasContent(taxonomy) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "classification")}</span>
          <FactList entries={[
            [t(locale, "kingdom"), taxonomy.kingdom || record.identity?.kingdom],
            [t(locale, "phylum"), taxonomy.phylum],
            [t(locale, "class"), taxonomy.class],
            [t(locale, "order"), taxonomy.order],
            [t(locale, "family"), taxonomy.family],
            [t(locale, "genus"), taxonomy.genus],
            [t(locale, "species"), taxonomy.species],
            [t(locale, "subspecies"), taxonomy.subSpecies],
            [t(locale, "recordType"), record.identity?.recordType],
            [t(locale, "origin"), record.identity?.originType],
          ]} locale={locale} />
        </section>}

        {(hasContent(record.morphology) || hasContent(record.identification) || hasContent(record.identity?.synonyms)) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "appearance")}</span>
          <LocalizedText value={speciesValue(record, "morphology.morphologyDescription", locale)} locale={locale} />
          <FactList entries={[
            [t(locale, "size"), record.morphology?.size?.min != null || record.morphology?.size?.max != null
              ? [record.morphology.size.min, record.morphology.size.max].filter((value) => value != null).join("–") + (record.morphology.size.unit ? ` ${record.morphology.size.unit}` : "")
              : null],
            [t(locale, "color"), record.morphology?.color],
            [t(locale, "bodyCovering"), record.morphology?.bodyCovering],
            [t(locale, "distinctiveFeatures"), record.morphology?.distinctiveFeatures],
            [t(locale, "identifyingFeatures"), record.identification?.identifyingFeatures],
            [t(locale, "synonyms"), record.identity?.synonyms],
          ]} locale={locale} />
          <LocalizedText value={speciesValue(record, "identification.identificationGuide", locale)} locale={locale} />
        </section>}

        {(imageMedia.length || videoMedia.length || audioMedia.length) > 0 && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "media")}</span>
          {imageMedia.length > 0 && <div className="public-media-grid">{imageMedia.map((item, index) => <figure className="public-media-card" key={`${item.secureUrl || item.url}-${index}`}>
            <img src={item.secureUrl || item.url} alt={item.altText || item.title || commonName || t(locale, "speciesPhoto")} loading="lazy" decoding="async" />
            {(item.credit || item.license || item.sourceUrl) && <figcaption>
              {item.credit && <span>{item.credit}</span>}
              {item.license && <span>{item.license}</span>}
              {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">{t(locale, "source")}</a>}
            </figcaption>}
          </figure>)}</div>}
          {videoMedia.length > 0 && <div className="public-media-grid">{videoMedia.map((item, index) => <figure className="public-media-card" key={`${item.secureUrl || item.url}-${index}`}>
            <video controls preload="metadata" poster={item.thumbnailUrl || undefined} src={item.secureUrl || item.url} />
            {(item.credit || item.license || item.sourceUrl) && <figcaption>
              {item.credit && <span>{item.credit}</span>}
              {item.license && <span>{item.license}</span>}
              {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">{t(locale, "source")}</a>}
            </figcaption>}
          </figure>)}</div>}
          {audioMedia.map((item, index) => <figure className="public-audio-card" key={`${item.secureUrl || item.url}-${index}`}>
            <figcaption>{item.title || item.description || t(locale, "audioTitle")}</figcaption>
            <audio controls preload="metadata" src={item.secureUrl || item.url} />
            {(item.credit || item.license || item.sourceUrl) && <small>{[item.credit, item.license].filter(Boolean).join(" · ")} {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">{t(locale, "source")}</a>}</small>}
          </figure>)}
        </section>}

        {hasContent(record.habitat) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "habitat")}</span>
          <LocalizedText value={speciesValue(record, "habitat.naturalHabitat", locale)} locale={locale} />
          <FactList entries={[
            [t(locale, "nativeRegions"), record.habitat.nativeRegions],
            [t(locale, "nativeCountries"), record.habitat.nativeCountries],
            [t(locale, "distribution"), record.habitat.distributionCountries],
            [t(locale, "habitatTypes"), record.habitat.habitatTypes],
            [t(locale, "ecosystems"), record.habitat.ecosystem],
            [t(locale, "climate"), record.habitat.climateTypes],
          ]} locale={locale} />
        </section>}

        {hasContent(record.lifeCycle) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "behavior")}</span>
          <LocalizedText value={speciesValue(record, "lifeCycle.lifeCycleNotes", locale)} locale={locale} />
          <FactList entries={[
            [t(locale, "lifeCycleStages"), record.lifeCycle.lifeCycleStages],
            [t(locale, "activityPattern"), record.lifeCycle.activityPattern],
            [t(locale, "breedingSeason"), record.lifeCycle.breedingSeason],
            [t(locale, "floweringSeason"), record.lifeCycle.floweringSeason],
            [t(locale, "pollinators"), record.lifeCycle.pollinators],
            [t(locale, "growthRate"), record.lifeCycle.growthRate],
          ]} locale={locale} />
        </section>}

        {hasContent(record.diet) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "diet")}</span>
          <LocalizedText value={speciesValue(record, "diet.dietNotes", locale)} locale={locale} />
          <FactList entries={[
            [t(locale, "dietType"), record.diet.dietType],
            [t(locale, "foodSources"), record.diet.foodSources],
            [t(locale, "prey"), record.diet.prey],
            [t(locale, "predators"), record.diet.predators],
            [t(locale, "feedingMethod"), record.diet.feedingMethod],
            [t(locale, "trophicLevel"), record.diet.trophicLevel],
          ]} locale={locale} />
        </section>}

        {hasContent(record.care) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "care")}</span>
          <LocalizedText value={speciesValue(record, "care.captiveCare", locale) || speciesValue(record, "care.plantingMethod", locale)} locale={locale} />
          <LocalizedText value={speciesValue(record, "care.careWarnings", locale)} locale={locale} />
          <FactList entries={[
            [t(locale, "domesticated"), record.care.domesticated],
            [t(locale, "careDifficulty"), record.care.careDifficulty],
            [t(locale, "cultivationSuitable"), record.care.cultivationSuitable],
            [t(locale, "plantingSeason"), record.care.plantingSeason],
            [t(locale, "commonPests"), record.care.commonPests],
          ]} locale={locale} />
        </section>}

        {hasContent(record.uses) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "uses")}</span>
          <LocalizedText value={speciesValue(record, "uses.ecosystemServices", locale) || speciesValue(record, "uses.economicImportance", locale)} locale={locale} />
          <LocalizedText value={speciesValue(record, "uses.useWarnings", locale)} locale={locale} />
          <FactList entries={[
            [t(locale, "foodUses"), record.uses.foodUses],
            [t(locale, "culturalUses"), record.uses.culturalUses],
            [t(locale, "evidenceLevel"), record.uses.evidenceLevel],
          ]} locale={locale} />
        </section>}

        {hasContent(record.safety) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "safety")}</span>
          {hasContent(record.safety.toxicityStatus) && <p className="public-status-pill">{record.safety.toxicityStatus.replaceAll("_", " ")}</p>}
          <LocalizedText value={speciesValue(record, "safety.safetyWarning", locale)} locale={locale} />
          <FactList entries={[
            [t(locale, "toxicity"), record.safety.toxicityLevel],
            [t(locale, "venomous"), record.safety.venomous],
            [t(locale, "toxicParts"), record.safety.toxicParts],
            [t(locale, "safetyPrecautions"), record.safety.safetyPrecautions],
          ]} locale={locale} />
          <p className="public-source-note">{t(locale, "safetyNote")}</p>
        </section>}

        {hasContent(record.ecology) && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "conservation")}</span>
          {hasContent(record.ecology.conservationStatus) && <p className="public-status-pill">{record.ecology.conservationStatus}</p>}
          <LocalizedText value={speciesValue(record, "ecology.ecologicalRole", locale) || speciesValue(record, "ecology.conservationActions", locale)} locale={locale} />
          {record.ecology.conservationAuthority && <p className="public-source-note">{t(locale, "source")}: {record.ecology.conservationAuthority}</p>}
          <FactList entries={[
            [t(locale, "populationTrend"), record.ecology.populationTrend],
            [t(locale, "majorThreats"), record.ecology.majorThreats],
          ]} locale={locale} />
        </section>}

        {sources.length > 0 && <section className="public-record-section">
          <span className="public-eyebrow">{t(locale, "sources")}</span>
          <ul className="public-sources">{sources.map((source, index) => <li key={`${source.url}-${index}`}>
            <a href={source.url} target="_blank" rel="noreferrer">{source.title || source.url}</a>
            {source.author && <span> — {source.author}</span>}
            {source.notes && <p>{source.notes}</p>}
          </li>)}</ul>
        </section>}
      </article>
      {relatedRecords.length > 0 && <section className="public-section related-species-section">
        <div className="public-section-heading">
          <div><span className="public-eyebrow">{t(locale, "keepExploring")}</span><h2>{t(locale, "relatedSpecies")}</h2></div>
          <Link className="public-card-more" href={localizedHref(`/categories/${category.key}`, locale)}>{t(locale, "viewCategory")} {categoryName} <span aria-hidden="true">→</span></Link>
        </div>
        <div className="public-species-grid">{relatedRecords.map((item) => <SpeciesCard key={String(item._id)} record={item} category={category} locale={locale} />)}</div>
      </section>}
    </main>
  </PublicPageFrame>;
}
