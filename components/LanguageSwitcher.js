"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getBrowserLocale, languageHref, languages, t } from "@/lib/public-i18n";

const languageStorageKey = "lifeatlas.locale";
const browserLanguageStorageKey = "lifeatlas.browser-locale";

export default function LanguageSwitcher({ locale }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  useEffect(() => {
    function syncLanguage() {
      const browserLocale = getBrowserLocale([
        ...(window.navigator.languages || []),
        window.navigator.language,
      ]);
      const storedLocale = window.localStorage.getItem(languageStorageKey);
      const previousBrowserLocale = window.localStorage.getItem(browserLanguageStorageKey);
      const validStoredLocale = languages.some((language) => language.code === storedLocale);
      const params = new URLSearchParams(queryString);
      const hasExplicitLocale = params.has("lang");
      const browserLanguageChanged = previousBrowserLocale && previousBrowserLocale !== browserLocale;
      const nextLocale = browserLanguageChanged || !previousBrowserLocale || !validStoredLocale
        ? browserLocale
        : storedLocale;

      window.localStorage.setItem(browserLanguageStorageKey, browserLocale);
      if (hasExplicitLocale) {
        window.localStorage.setItem(languageStorageKey, locale);
        return;
      }

      if (nextLocale !== locale) {
        window.localStorage.setItem(languageStorageKey, nextLocale);
        params.set("lang", nextLocale);
        const query = params.toString();
        window.location.replace(`${pathname}${query ? `?${query}` : ""}${window.location.hash}`);
        return;
      }

      window.localStorage.setItem(languageStorageKey, nextLocale);
    }

    syncLanguage();
    window.addEventListener("languagechange", syncLanguage);
    return () => window.removeEventListener("languagechange", syncLanguage);
  }, [locale, pathname, queryString]);

  const currentLanguage = languages.find((language) => language.code === locale);
  const currentUrl = `${pathname}${queryString ? `?${queryString}` : ""}`;

  return <div className="public-language-control">
    <details className="public-language-menu">
      <summary aria-label={t(locale, "chooseLanguage")} title={t(locale, "chooseLanguage")}>
        <span>{currentLanguage?.label || languages[0].label}</span>
        <span aria-hidden="true">⌄</span>
      </summary>
      <div className="public-language-options">
        {languages.map((language) => <a
          key={language.code}
          href={languageHref(currentUrl, language.code)}
          hrefLang={language.code}
          aria-current={language.code === locale ? "page" : undefined}
        >{language.label}</a>)}
      </div>
    </details>
  </div>;
}
