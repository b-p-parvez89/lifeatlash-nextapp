import Link from "next/link";
import Image from "next/image";
import Script from "next/script";
import { Suspense } from "react";
import logo from "../logo.png";
import AdSenseSlot from "./AdSenseSlot";
import LanguageSwitcher from "./LanguageSwitcher";
import { languages, localizedHref, speciesValue, t } from "@/lib/public-i18n";

const adsEnabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === "true"
  && process.env.NEXT_PUBLIC_ADSENSE_CLIENT
  && process.env.NEXT_PUBLIC_ADSENSE_SLOT;

export function PublicHeader({ locale }) {
  return <header className="public-header">
    <Link href={localizedHref("/", locale)} className="public-brand" aria-label="LifeAtlas home">
      <Image src={logo} alt="LifeAtlas — Explore Every Living Thing" className="public-logo-image" priority />
    </Link>
    <nav className="public-nav" aria-label="Main navigation">
      <Link href={localizedHref("/#categories", locale)}>{t(locale, "navCategories")}</Link>
      <Link href={localizedHref("/species", locale)}>{t(locale, "navSpecies")}</Link>
      <Suspense fallback={<span className="public-language-loading" aria-hidden="true" />}>
        <LanguageSwitcher locale={locale} />
      </Suspense>
    </nav>
  </header>;
}

export function PublicFooter({ locale }) {
  return <footer className="public-footer">
    <span>LifeAtlas</span>
    <span>{t(locale, "footerTagline")}</span>
    <nav aria-label="Footer navigation">
      <Link href={localizedHref("/about", locale)}>{t(locale, "aboutLink")}</Link>
      <Link href={localizedHref("/privacy", locale)}>{t(locale, "privacyLink")}</Link>
    </nav>
  </footer>;
}

export function SpeciesCard({ record, category, locale = "en" }) {
  const image = record.media?.coverImage?.secureUrl || record.media?.coverImage?.url || category?.imageUrl;
  const description = speciesValue(record, "identity.shortDescription", locale) || t(locale, "descriptionFallback");
  const commonName = speciesValue(record, "identity.commonName", locale) || record.identity?.commonNameBn || record.identity?.scientificName;
  return <Link className="public-species-card" href={localizedHref(`/species/${record.identity.slug}`, locale)}>
    <div className="public-species-image-wrap">
      {image
        ? <img className="public-species-image" src={image} alt={commonName} loading="lazy" decoding="async" />
        : <div className="public-image-placeholder">LifeAtlas</div>}
      {category?.name?.en && <span className="public-card-tag">{category.name?.[locale] || category.name.en}</span>}
    </div>
    <div className="public-species-copy">
      <h3>{commonName}</h3>
      <p className="public-scientific-name">{record.identity.scientificName}</p>
      <p className="public-card-description">{description}</p>
      <span className="public-card-more">{t(locale, "viewRecord")} <span aria-hidden="true">→</span></span>
    </div>
  </Link>;
}

export function PublicPageFrame({ children, locale = "en" }) {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  const direction = languages.find((language) => language.code === locale)?.dir || "ltr";
  return <div className="public-site">
    <div lang={locale} dir={direction}>
      <PublicHeader locale={locale} />
      {children}
      <PublicFooter locale={locale} />
    </div>
    {adsEnabled && <Script
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`}
    />}
  </div>;
}

export { AdSenseSlot };
