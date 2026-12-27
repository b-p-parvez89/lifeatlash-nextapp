import test from "node:test";
import assert from "node:assert/strict";
import { getBrowserLocale, getLocale, languageHref, languages, localeAlternates, localizedHref, missingTranslationKeys, speciesValue, t } from "../lib/public-i18n.js";

test("all public interface messages exist in each supported language", () => {
  for (const { code } of languages) {
    assert.deepEqual(missingTranslationKeys(code), [], `${code} has untranslated interface messages`);
  }
});

test("unsupported locales fall back to English", () => {
  assert.equal(getLocale("de"), "en");
  assert.equal(t("de", "navSpecies"), t("en", "navSpecies"));
});

test("browser locales match supported language tags in preference order", () => {
  assert.equal(getBrowserLocale(["de-DE", "fr-CA"]), "fr");
  assert.equal(getBrowserLocale(["zh-Hans-CN"]), "zh");
  assert.equal(getBrowserLocale(["de-DE"]), "en");
});

test("language links preserve the current route, query and fragment", () => {
  assert.equal(localizedHref("/species?q=oak&page=2#results", "fr"), "/species?q=oak&page=2&lang=fr#results");
  assert.equal(localizedHref("/species", "en"), "/species");
});

test("language menu links preserve the route and explicitly select English", () => {
  assert.equal(languageHref("/species?q=oak&page=2#results", "hi"), "/species?q=oak&page=2&lang=hi#results");
  assert.equal(languageHref("/species?lang=bn", "en"), "/species?lang=en");
});

test("localized metadata has a matching canonical and language alternates", () => {
  const alternates = localeAlternates("/species", "ar");
  assert.equal(alternates.canonical, "/species?lang=ar");
  assert.equal(alternates.languages.bn, "/species?lang=bn");
  assert.equal(alternates.languages.en, "/species");
});

test("species common names prefer localized translations", () => {
  const record = {
    identity: {
      commonName: "Golden eagle",
      commonNameBn: "সোনালি ঈগল",
      commonNames: [{ language: "fr", name: "Aigle royal" }],
    },
    translations: { identity: { commonName: { es: "Águila real" } } },
  };
  assert.equal(speciesValue(record, "identity.commonName", "bn"), "সোনালি ঈগল");
  assert.equal(speciesValue(record, "identity.commonName", "fr"), "Aigle royal");
  assert.equal(speciesValue(record, "identity.commonName", "es"), "Águila real");
  assert.equal(speciesValue(record, "identity.commonName", "en"), "Golden eagle");
});
