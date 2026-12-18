"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { languages, t } from "@/lib/public-i18n";

const languageStorageKey = "lifeatlas.locale";

export default function LanguageSwitcher({ locale }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();

  useEffect(() => {
    const storedLocale = window.localStorage.getItem(languageStorageKey);
    const validStoredLocale = languages.some((language) => language.code === storedLocale);
    const params = new URLSearchParams(queryString);
    const hasExplicitLocale = params.has("lang");

    if (hasExplicitLocale) {
      window.localStorage.setItem(languageStorageKey, locale);
      return;
    }

    if (validStoredLocale && storedLocale !== locale) {
      params.set("lang", storedLocale);
      const query = params.toString();
      window.location.replace(`${pathname}${query ? `?${query}` : ""}${window.location.hash}`);
      return;
    }

    if (!validStoredLocale) window.localStorage.setItem(languageStorageKey, locale);
  }, [locale, pathname, queryString]);

  function changeLanguage(event) {
    const params = new URLSearchParams(searchParams.toString());
    const nextLocale = event.target.value;
    window.localStorage.setItem(languageStorageKey, nextLocale);
    if (nextLocale === "en") params.delete("lang");
    else params.set("lang", nextLocale);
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
