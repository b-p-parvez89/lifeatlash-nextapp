"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { getBrowserLocale, languages, t } from "@/lib/public-i18n";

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
      if (hasExplicitLocale && !browserLanguageChanged) {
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

  function changeLanguage(event) {
    const params = new URLSearchParams(searchParams.toString());
    const nextLocale = event.target.value;
    window.localStorage.setItem(languageStorageKey, nextLocale);
    window.localStorage.setItem(browserLanguageStorageKey, getBrowserLocale([
      ...(window.navigator.languages || []),
      window.navigator.language,
    ]));
    params.set("lang", nextLocale);
    const query = params.toString();
    window.location.assign(`${pathname}${query ? `?${query}` : ""}${window.location.hash}`);
  }

  return <div className="public-language-control">
    <label>
      <span className="visually-hidden">{t(locale, "chooseLanguage")}</span>
      <select aria-label={t(locale, "chooseLanguage")} value={locale} onChange={changeLanguage}>
        {languages.map((language) => <option key={language.code} value={language.code}>{language.label}</option>)}
      </select>
    </label>
  </div>;
}
