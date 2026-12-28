import Link from "next/link";
import { connectDB } from "@/lib/db";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { AdSenseSlot, PublicPageFrame, SpeciesCard } from "@/components/PublicSite";
import { getLocale, localeAlternates, localizedHref, t } from "@/lib/public-i18n";

const pageSize = 24;

export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  const query = typeof search?.q === "string" ? search.q.trim() : "";
  const requestedPage = Number.parseInt(search?.page, 10);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 1 ? requestedPage : 1;
  const canonicalPath = !query && page > 1 ? `/species?page=${page}` : "/species";
  const title = t(locale, "catalogueTitle");
  const description = t(locale, "catalogueDescription");
  return {
    title,
    description,
    alternates: localeAlternates(canonicalPath, locale),
    openGraph: { title, description, url: localizedHref(canonicalPath, locale) },
    twitter: { card: "summary", title, description },
    ...(query ? { robots: { index: false, follow: true } } : {}),
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default async function SpeciesIndexPage({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  const query = typeof search?.q === "string" ? search.q.trim().slice(0, 80) : "";
  const requestedPage = Number.parseInt(search?.page, 10);
  const requestedPageNumber = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const filter = { "system.status": "published" };

  if (query) {
    const term = new RegExp(escapeRegex(query), "i");
    filter.$or = [
      { "identity.commonName": term },
      { "identity.commonNameBn": term },
      { "identity.scientificName": term },
      { "identity.recordId": term },
    ];
  }

  await connectDB();
  const total = await Species.countDocuments(filter);
  const totalPages = Math.ceil(total / pageSize);
  const page = Math.min(requestedPageNumber, Math.max(totalPages, 1));
  const records = await Species.find(filter)
    .select("identity.slug identity.commonName identity.commonNameBn identity.scientificName identity.shortDescription identity.commonNames identity.categoryId translations.identity.commonName translations.identity.shortDescription media.coverImage system.isFeatured")
    .sort({ "system.isFeatured": -1, "identity.commonName": 1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .lean();
  const categoryIds = records.map((record) => record.identity?.categoryId).filter(Boolean);
  const categories = categoryIds.length
    ? await Category.find({ _id: { $in: categoryIds } }).select("name").lean()
    : [];
  const categoriesById = new Map(categories.map((category) => [String(category._id), category]));
  const pageLink = (pageNumber) => localizedHref(`/species?${new URLSearchParams({
    ...(query ? { q: query } : {}),
    page: String(pageNumber),
  }).toString()}`, locale);

  return <PublicPageFrame locale={locale}>
    <main className="public-content">
      <section className="public-listing-heading">
        <span className="public-eyebrow">{t(locale, "catalogueTitle")}</span>
        <h1>{t(locale, "catalogueTitle")}</h1>
        <p>{t(locale, "catalogueDescription")}</p>
        <form className="public-search-form" action="/species" method="get" role="search">
          {locale !== "en" && <input type="hidden" name="lang" value={locale} />}
          <label className="visually-hidden" htmlFor="species-search">{t(locale, "searchButton")}</label>
          <input id="species-search" type="search" name="q" maxLength={80} defaultValue={query} placeholder={t(locale, "searchPlaceholder")} />
          <button type="submit">{t(locale, "searchButton")}</button>
        </form>
        <p className="public-section-note">{total} {total === 1 ? t(locale, "resultRecord") : t(locale, "resultRecords")}</p>
      </section>
      <AdSenseSlot />
      {records.length
        ? <div className="public-species-grid">{records.map((record) => <SpeciesCard key={String(record._id)} record={record} category={categoriesById.get(String(record.identity?.categoryId))} locale={locale} />)}</div>
        : <p className="public-empty">{query ? `${t(locale, "noSearchResult")} “${query}”.` : t(locale, "emptySpecies")}</p>}
      {totalPages > 1 && <nav className="public-pagination" aria-label="Species catalogue pages">
        {page > 1 && <Link href={pageLink(page - 1)}>← {t(locale, "previous")}</Link>}
        <span>{t(locale, "page")} {page} / {totalPages}</span>
        {page < totalPages && <Link href={pageLink(page + 1)}>{t(locale, "next")} →</Link>}
      </nav>}
    </main>
  </PublicPageFrame>;
}
