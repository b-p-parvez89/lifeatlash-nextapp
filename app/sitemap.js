import { unstable_cache } from "next/cache";
import { connectDB } from "@/lib/db";
import Category from "@/models/Category";
import Species from "@/models/Species";
import { absoluteUrl, siteUrl } from "@/lib/site-config";

export const dynamic = "force-dynamic";

const getSitemapRecords = unstable_cache(
  async () => {
    await connectDB();
    const [categories, species] = await Promise.all([
      Category.find({ key: { $exists: true, $ne: "" } }).select("key updatedAt").lean(),
      Species.find({ "system.status": "published", "seo.seoIndex": { $ne: false } })
        .select("identity.slug updatedAt seo.canonicalUrl")
        .lean(),
    ]);

    return {
      categories: categories.map((category) => ({
        key: category.key,
        lastModified: category.updatedAt?.toISOString(),
      })),
      species: species.map((record) => ({
        slug: record.identity.slug,
        canonicalUrl: record.seo?.canonicalUrl,
        lastModified: record.updatedAt?.toISOString(),
      })),
    };
  },
  ["lifeatlas-sitemap-records"],
  { revalidate: 3600, tags: ["sitemap"] },
);

function getSpeciesSitemapEntry(record) {
  const configuredCanonical = typeof record.canonicalUrl === "string" ? record.canonicalUrl.trim() : "";
  let url;
  try {
    url = new URL(configuredCanonical || `/species/${record.slug}`, siteUrl);
  } catch (error) {
    console.warn(`Skipping species sitemap entry with an invalid canonical URL: ${record.slug}`, error);
    return null;
  }
  if (url.origin !== siteUrl.origin || url.search || url.hash) return null;
  return {
    url: url.toString(),
    lastModified: record.lastModified,
    changeFrequency: "monthly",
    priority: 0.6,
  };
}

export default async function sitemap() {
  const { categories, species } = await getSitemapRecords();
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/species"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/about"), changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/privacy"), changeFrequency: "yearly", priority: 0.3 },
    ...categories.map((category) => ({
      url: absoluteUrl(`/categories/${category.key}`),
      lastModified: category.lastModified,
      changeFrequency: "weekly",
      priority: 0.7,
    })),
    ...species.map(getSpeciesSitemapEntry).filter(Boolean),
  ];
}
