import { PublicPageFrame } from "@/components/PublicSite";
import { getLocale, localeAlternates, localizedHref, t } from "@/lib/public-i18n";

export async function generateMetadata({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  const title = t(locale, "aboutTitle");
  const description = t(locale, "aboutIntro");
  return {
    title,
    description,
    alternates: localeAlternates("/about", locale),
    openGraph: { type: "website", title, description, url: localizedHref("/about", locale) },
    twitter: { card: "summary", title, description },
  };
}

export default async function AboutPage({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  return <PublicPageFrame locale={locale}>
    <main className="public-content public-info-page">
      <span className="public-eyebrow">{t(locale, "aboutEyebrow")}</span>
      <h1>{t(locale, "aboutTitle")}</h1>
      <p>{t(locale, "aboutIntro")}</p>
      <p>{t(locale, "aboutRecords")}</p>
      <h2>{t(locale, "ourApproach")}</h2>
      <ul>
        <li>{t(locale, "aboutPoint1")}</li>
        <li>{t(locale, "aboutPoint2")}</li>
        <li>{t(locale, "aboutPoint3")}</li>
      </ul>
    </main>
  </PublicPageFrame>;
}
