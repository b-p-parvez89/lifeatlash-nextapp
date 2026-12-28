import { PublicPageFrame } from "@/components/PublicSite";
import { getLocale, localeAlternates, localizedHref, t } from "@/lib/public-i18n";

export async function generateMetadata({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  const title = t(locale, "privacyTitle");
  const description = t(locale, "privacyIntro");
  return {
    title,
    description,
    alternates: localeAlternates("/privacy", locale),
    openGraph: { type: "website", title, description, url: localizedHref("/privacy", locale) },
    twitter: { card: "summary", title, description },
  };
}

export default async function PrivacyPage({ searchParams }) {
  const search = await searchParams;
  const locale = getLocale(search?.lang);
  const adsEnabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === "true"
    && process.env.NEXT_PUBLIC_ADSENSE_CLIENT
    && process.env.NEXT_PUBLIC_ADSENSE_SLOT;

  return <PublicPageFrame locale={locale}>
    <main className="public-content public-info-page">
      <span className="public-eyebrow">{t(locale, "privacyEyebrow")}</span>
      <h1>{t(locale, "privacyTitle")}</h1>
      <p>{t(locale, "privacyIntro")}</p>
      <h2>{t(locale, "serverDataTitle")}</h2>
      <p>{t(locale, "serverData")}</p>
      <h2>{t(locale, "advertising")}</h2>
      {adsEnabled
        ? <><p>{t(locale, "adsEnabled")}</p><p><a href="https://policies.google.com/technologies/ads" target="_blank" rel="noreferrer">{t(locale, "googleAdsPolicies")}</a></p></>
        : <p>{t(locale, "adsDisabled")}</p>}
      <h2>{t(locale, "contact")}</h2>
      <p>{t(locale, "contactText")}</p>
    </main>
  </PublicPageFrame>;
}
