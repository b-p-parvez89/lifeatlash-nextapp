"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { speciesTemplate } from "@/lib/species-template";

const objectArrayTemplates = {
  localNames: { name: "", language: "en", region: "" },
  commonNames: { name: "", language: "en", region: "" },
  sources: {
    title: "", author: "", publisher: "", url: "", doi: "", publicationDate: "",
    accessDate: "", sourceType: "website", reliability: "unverified", notes: "",
  },
  similarSpecies: { species: "", reason: "", differences: "" },
  images: mediaTemplate("gallery", "image"), gallery: mediaTemplate("gallery", "image"), habitatImages: mediaTemplate("habitat", "image"), anatomyImages: mediaTemplate("anatomy", "image"),
  lifeStageImages: mediaTemplate("life-stage", "image"), videos: mediaTemplate("video", "video"), audios: mediaTemplate("audio", "audio"),
  documents: mediaTemplate("document", "raw"), externalMedia: mediaTemplate("external", "image"),
};

const localizedFields = new Set([
  "shortDescription", "fullDescription", "morphologyDescription", "naturalHabitat",
  "lifeCycleNotes", "nutritionalComposition", "foodPreparation", "dietNotes", "captiveCare",
  "plantingMethod", "enclosureRequirements", "dietInCaptivity", "enrichmentNeeds",
  "handlingGuidance", "healthCareNotes", "careWarnings", "economicImportance", "foodUses",
  "medicinalTraditionalUses", "reportedBenefits", "timberUses", "industrialUses",
  "ornamentalUses", "agriculturalUses", "scientificUses", "culturalUses", "ecosystemServices",
  "otherUses", "useWarnings", "venomDetails", "symptoms", "firstAidGuidance",
  "safetyPrecautions", "safetyWarning", "ecologicalRole", "biodiversityImportance",
  "conservationActions", "ecologicalNotes", "identificationGuide", "seasonalNotes",
  "culturalSignificance", "historicalImportance", "traditionalKnowledge", "folklore",
  "religiousSignificance", "indigenousKnowledgeNotes",
  "verificationNotes",
]);

const rangeFields = new Set([
  "size", "length", "height", "weight", "width", "wingspan", "depthRange", "altitude",
  "temperatureRange", "annualRainfall", "soilPH", "temperatureNeeds",
]);

const languages = ["en", "bn", "hi", "ar", "es", "fr", "zh", "pt"];
const languageLabels = { en: "English", bn: "বাংলা", hi: "हिन्दी", ar: "العربية", es: "Español", fr: "Français", zh: "中文", pt: "Português" };
function mediaTemplate(category = "gallery", resourceType = "image") {
  return {
    publicId: "", url: "", secureUrl: "", resourceType, format: "", title: "",
    description: "", altText: "", category, thumbnailUrl: "", duration: null,
    fileSize: null, width: null, height: null, credit: "", license: "", sourceUrl: "",
    uploadedAt: "",
  };
}

function mergeTemplate(template, value, path = []) {
  if (Array.isArray(template)) return Array.isArray(value) ? value : template;
  const key = path[path.length - 1];
  if (template === null && key === "coverImage") template = mediaTemplate();
  if (isObject(template) && localizedFields.has(key) && typeof value === "string") return { ...template, en: value };
  if (isObject(template) && Object.keys(template).length === 0) {
    if (localizedFields.has(key)) template = Object.fromEntries(languages.map((language) => [language, ""]));
    if (rangeFields.has(key)) template = { min: null, max: null, unit: "" };
  }
  if (template && typeof template === "object") {
    const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    return Object.fromEntries(Object.entries({ ...template, ...source }).map(([key, item]) => [
      key,
      key in template ? mergeTemplate(template[key], item, [...path, key]) : item,
    ]));
  }
  return value === undefined ? template : value;
}

function labelFor(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function setAtPath(source, path, value) {
  const result = Array.isArray(source) ? [...source] : { ...source };
  const [head, ...tail] = path;
  if (!tail.length) result[head] = value;
  else {
    const child = source?.[head];
    const next = child && typeof child === "object" ? child : (/^\d+$/.test(tail[0]) ? [] : {});
    result[head] = setAtPath(next, tail, value);
  }
  return result;
}

function initialArrayItem(path, current) {
  if (current.length) {
    const sample = current[0];
    if (sample && typeof sample === "object") return { ...sample };
    return typeof sample === "number" ? "" : "";
  }
  const key = path[path.length - 1];
  if (key in objectArrayTemplates) return structuredClone(objectArrayTemplates[key]);
  return "";
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function mergeGeneratedValues(current, generated) {
  if (typeof generated === "string") {
    const trimmed = generated.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        generated = JSON.parse(trimmed);
      } catch {
        // Keep the existing field value if the model returned broken JSON.
      }
    }
    if (typeof generated === "string" && isObject(current)) {
      return Object.hasOwn(current, "en") ? { ...current, en: generated } : current;
    }
    if (typeof generated === "string" && Array.isArray(current)) return current;
  }
  if (Array.isArray(generated)) {
    if (!Array.isArray(current)) return current === undefined ? generated : current;
    return current.length ? current : generated;
  }
  if (isObject(generated)) {
    if (Array.isArray(current)) return current;
    const existing = isObject(current) ? current : {};
    return Object.fromEntries(Object.entries({ ...existing, ...generated }).map(([key, value]) => [
      key,
      key in generated ? mergeGeneratedValues(existing[key], value) : value,
    ]));
  }
  if (generated === null || generated === undefined) return current ?? generated;
  if (typeof generated === "string") {
    if (isObject(current) || Array.isArray(current)) return current;
    return typeof current === "string" && current.trim() && current !== "unknown" ? current : generated;
  }
  return current === null || current === undefined ? generated : current;
}

function slugify(value) {
  return String(value || "organism")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "organism";
}

export default function PlantEditor({ initialData = null, id = null }) {
  const [data, setData] = useState(() => mergeTemplate(speciesTemplate, initialData || {}));
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generationStatus, setGenerationStatus] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState("");
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [translationStatus, setTranslationStatus] = useState({});
  const [fieldGenerationStatus, setFieldGenerationStatus] = useState({});
  const [localNameRequest, setLocalNameRequest] = useState({ region: "", language: "bn" });
  const translationJobs = useRef({});
  const router = useRouter();

  useEffect(() => {
    let active = true;
    fetch("/api/categories")
      .then((response) => response.json())
      .then((result) => { if (active) setCategories(result.categories || []); })
      .catch(() => { if (active) setCategories([]); })
      .finally(() => { if (active) setCategoriesLoading(false); });
    return () => { active = false; };
  }, []);

  function update(path, value) {
    setData((current) => setAtPath(current, path, value));
    const changedPath = path.join(".");
    setFieldErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== changedPath && !key.startsWith(`${changedPath}.`) && !changedPath.startsWith(`${key}.`))));
  }

  function fieldError(path) {
    return fieldErrors[path.join(".")];
  }

  async function uploadSpeciesMedia(file, path, mediaType) {
    if (!file) return;
    const key = path.join(".");
    setUploadingMedia(key);
    setError("");
    try {
      const payload = new FormData();
      payload.append("file", file);
      payload.append("mediaType", mediaType);
      const response = await fetch("/api/media/upload", { method: "POST", body: payload });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not upload media.");
      const asset = result.asset;
      for (const field of ["publicId", "url", "secureUrl", "resourceType", "format", "fileSize", "width", "height", "duration", "uploadedAt"]) {
        update([...path, field], asset[field] ?? (field === "duration" || field === "width" || field === "height" ? null : ""));
      }
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setUploadingMedia("");
    }
  }

  async function generateSpeciesRecord() {
    const name = data.identity?.scientificName?.trim() || data.identity?.commonName?.trim();
    if (!name) {
      setError("Enter a common or scientific name first.");
      return;
    }
    setGenerating(true);
    setError("");
    setGenerationStatus("Generating species details and translating text into 8 languages…");
    try {
      const response = await fetch("/api/species/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, organismGroup: data.identity.organismGroup || "unknown" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not generate species details.");
      const suffix = Date.now().toString(36);
      setData((current) => {
        const merged = mergeGeneratedValues(current, result.data);
        if (!isObject(merged.identity)) merged.identity = { ...current.identity };
        const slugBase = slugify(merged.identity?.scientificName || merged.identity?.commonName || name);
        if (!merged.identity.recordId) merged.identity.recordId = `LA-${slugBase.toUpperCase()}-${suffix.toUpperCase()}`;
        if (!merged.identity.slug) merged.identity.slug = `${slugBase}-${suffix}`;
        return merged;
      });
      const mediaCount = result.mediaFound || { images: 0, videos: 0 };
      const mediaMessage = `Found ${mediaCount.images} Commons image(s) and ${mediaCount.videos} video(s).`;
      const contentMessage = result.warning || "Generated details and translations are ready. Review facts and edit as needed.";
      setGenerationStatus(`${contentMessage} ${mediaMessage}`);
    } catch (generationError) {
      setError(generationError.message);
      setGenerationStatus("");
    } finally {
      setGenerating(false);
    }
  }

  function translateEnglishField(path, sourceText, translateNow = false) {
    const groupPath = path.slice(0, -1);
    const jobKey = groupPath.join(".");
    const previousJob = translationJobs.current[jobKey];
    if (previousJob?.timer) clearTimeout(previousJob.timer);
    previousJob?.controller?.abort();
    if (!sourceText.trim()) {
      setTranslationStatus((current) => ({ ...current, [jobKey]: translateNow ? "Enter English text first." : "" }));
      return;
    }

    const job = { timer: null, controller: null };
    translationJobs.current[jobKey] = job;
    job.timer = setTimeout(async () => {
      const controller = new AbortController();
      job.controller = controller;
      setTranslationStatus((current) => ({ ...current, [jobKey]: "Translating into the other 7 supported languages…" }));
      try {
        const response = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: sourceText }),
          signal: controller.signal,
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Translation failed");
        if (translationJobs.current[jobKey] !== job) return;
        for (const language of ["bn", "ar", "fr", "hi", "es", "zh", "pt"]) {
          if (result.translations?.[language]) update([...groupPath, language], result.translations[language]);
        }
        setTranslationStatus((current) => ({ ...current, [jobKey]: "Translations ready. You can edit each language." }));
      } catch (translationError) {
        if (translationError.name === "AbortError" || translationJobs.current[jobKey] !== job) return;
        setTranslationStatus((current) => ({ ...current, [jobKey]: translationError.message }));
      }
    }, translateNow ? 0 : 1400);
  }

  async function generateField(field, options = {}) {
    const key = options.path?.join(".") || `identity.${field}`;
    const region = String(options.region || "").trim();
    const language = String(options.language || "").trim();
    if ((field === "localNames" || ((field === "commonNames") && (region || language))) && (!region || !language)) {
      setFieldGenerationStatus((current) => ({ ...current, [key]: "Enter both region/country and language first." }));
      return;
    }
    const name = data.identity?.scientificName?.trim() || data.identity?.commonName?.trim();
    if (!name) {
      setFieldGenerationStatus((current) => ({ ...current, [key]: "Enter a scientific or common name first." }));
      return;
    }
    setFieldGenerationStatus((current) => ({ ...current, [key]: "Generating…" }));
    try {
      const response = await fetch("/api/species/field-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field, fieldName: options.fieldName, region, language, scientificName: data.identity.scientificName,
          commonName: data.identity.commonName, organismGroup: data.identity.organismGroup,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Could not generate this field.");
      const generated = result.data || {};
      if (field === "description") {
        const text = String(generated.text || "").trim();
        if (!text) throw new Error("No reliable description was found. Try another field or check the name.");
        update([...options.path, "en"], text);
        setFieldGenerationStatus((current) => ({ ...current, [key]: "Generated. Translating into 7 other languages…" }));
        translateEnglishField([...options.path, "en"], text, true);
        setFieldGenerationStatus((current) => ({ ...current, [key]: "Generated; translation started." }));
      } else if (field === "synonyms") {
        const existing = Array.isArray(data.identity.synonyms) ? data.identity.synonyms : [];
        update(["identity", "synonyms"], [...new Set([...existing, ...(generated.synonyms || [])].filter(Boolean))]);
        setFieldGenerationStatus((current) => ({ ...current, [key]: generated.synonyms?.length ? "Synonyms added." : "No established synonyms found." }));
      } else {
        const listKey = field;
        const existing = Array.isArray(data.identity[listKey]) ? [...data.identity[listKey]] : [];
        const items = field === "localNames" ? generated.names || [] : generated.commonNames || [];
        if (Number.isInteger(options.index)) {
          const item = items[0];
          if (!item?.name) throw new Error("No established name found for that region and language.");
          existing[options.index] = { ...existing[options.index], ...item };
          update(["identity", listKey], existing);
        } else {
          const known = new Set(existing.map((item) => `${item?.name}|${item?.language}|${item?.region}`.toLowerCase()));
          update(["identity", listKey], [...existing, ...items.filter((item) => item?.name && !known.has(`${item.name}|${item.language}|${item.region}`.toLowerCase()))]);
          if (field === "commonNames") {
            const english = generated.commonName || items.find((item) => item.language === "en")?.name;
            const bengali = generated.commonNameBn || items.find((item) => item.language === "bn")?.name;
            if (!data.identity.commonName && english) update(["identity", "commonName"], english);
            if (!data.identity.commonNameBn && bengali) update(["identity", "commonNameBn"], bengali);
          }
        }
        setFieldGenerationStatus((current) => ({ ...current, [key]: items.length ? "Names added." : "No reliable names found for this request." }));
      }
    } catch (generationError) {
      setFieldGenerationStatus((current) => ({ ...current, [key]: generationError.message }));
    }
  }

  async function translatePlainField(path, sourceText) {
    const key = path.join(".");
    if (!String(sourceText || "").trim()) {
      setTranslationStatus((current) => ({ ...current, [key]: "Enter text first." }));
      return;
    }
    setTranslationStatus((current) => ({ ...current, [key]: "Translating into 7 other languages…" }));
    try {
      const response = await fetch("/api/translate", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: sourceText }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Translation failed.");
      update(["translations", ...path], { en: sourceText, ...result.translations });
      setTranslationStatus((current) => ({ ...current, [key]: "Translations ready. You can edit each language." }));
    } catch (translationError) {
      setTranslationStatus((current) => ({ ...current, [key]: translationError.message }));
    }
  }

  function renderPlainTranslations(path, sourceText) {
    const key = path.join(".");
    const translated = path.reduce((current, part) => current?.[part], data.translations || {});
    const isTranslatable = typeof sourceText === "string" && sourceText.trim() &&
      !["media", "system", "translations"].includes(path[0]) &&
      !["recordId", "slug", "scientificName", "commonNameBn", "doi", "url", "canonicalUrl", "ogImage", "publicId", "secureUrl", "sourceUrl", "categoryId", "language", "en", "bn", "hi", "ar", "es", "fr", "zh", "pt"].includes(String(path[path.length - 1])) &&
      !(path[0] === "identity" && ["localNames", "commonNames"].includes(path[1]) && path[path.length - 1] === "name") &&
      !(path.length > 1 && localizedFields.has(path[path.length - 2]));
    if (!isTranslatable) return null;
    return <div className="plain-translation-editor">
      <button type="button" className="btn secondary translate-button" disabled={translationStatus[key]?.startsWith("Translating")} onClick={() => translatePlainField(path, sourceText)}>
        {translationStatus[key]?.startsWith("Translating") ? "Translating…" : "Translate this field to 8 languages"}
      </button>
      {translationStatus[key] && <small className="translation-status">{translationStatus[key]}</small>}
      <details>
        <summary>Translations for this field</summary>
        <div className="form-grid">
          {languages.map((language) => <div className="field" key={`${key}-${language}`}>
            <label htmlFor={`${key}-${language}`}>{languageLabels[language]}</label>
            <input id={`${key}-${language}`} value={language === "en" ? sourceText : translated?.[language] || ""}
              readOnly={language === "en"} onChange={(event) => update(["translations", ...path, language], event.target.value)} />
          </div>)}
        </div>
      </details>
    </div>;
  }

  function renderField(value, path, key) {
    const label = languageLabels[key] || labelFor(key);
    const isEnglishTranslationSource = key === "en" && path.length > 2 && localizedFields.has(path[path.length - 2]);
    const translationKey = isEnglishTranslationSource ? path.slice(0, -1).join(".") : null;

    if (Array.isArray(value)) {
      const arrayKey = path.join(".");
      const isLocalNames = arrayKey === "identity.localNames";
      const isCommonNames = arrayKey === "identity.commonNames";
      const isSynonyms = arrayKey === "identity.synonyms";
      return <fieldset className="editor-fieldset" key={path.join(".")}>
        <legend>{label}</legend>
        {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
        {value.map((item, index) => <div className="array-item" key={`${path.join(".")}-${index}`}>
          {isObject(item)
            ? <fieldset className="editor-fieldset array-object"><legend>{label} {index + 1}</legend>
                {Object.entries(item).map(([childKey, childValue]) => renderField(childValue, [...path, index, childKey], childKey))}
                {(isLocalNames || isCommonNames) && <button type="button" className="btn secondary" onClick={() => generateField(isLocalNames ? "localNames" : "commonNames", { path: [...path, index], index, region: item.region, language: item.language })}>Generate name for this region</button>}
                {(isLocalNames || isCommonNames) && fieldGenerationStatus[[...path, index].join(".")] && <small className="translation-status">{fieldGenerationStatus[[...path, index].join(".")]}</small>}
              </fieldset>
            : <div className="field array-value"><label htmlFor={[...path, index].join("-")}>{label} {index + 1}</label>
                <input id={[...path, index].join("-")} value={item ?? ""} type={typeof item === "number" ? "number" : "text"}
                  onChange={(event) => {
                    update([...path, index], typeof item === "number" ? (event.target.value === "" ? null : Number(event.target.value)) : event.target.value);
                    if (typeof item === "string") setTranslationStatus((current) => ({ ...current, [[...path, index].join(".")]: "Source changed; translate again to refresh." }));
                  }} />
                {renderPlainTranslations([...path, index], item)}
              </div>}
          <button type="button" className="btn secondary array-remove" onClick={() => update(path, value.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
        </div>)}
        {isLocalNames && <div className="actions">
          <input aria-label="Region or country for local name" placeholder="Region or country (e.g. Bangladesh)" value={localNameRequest.region} onChange={(event) => setLocalNameRequest((current) => ({ ...current, region: event.target.value }))} />
          <input aria-label="Language for local name" placeholder="Language (e.g. bn or Bangla)" value={localNameRequest.language} onChange={(event) => setLocalNameRequest((current) => ({ ...current, language: event.target.value }))} />
          <button type="button" className="btn secondary" onClick={() => generateField("localNames", localNameRequest)}>Generate local name</button>
          {fieldGenerationStatus["identity.localNames"] && <small className="translation-status">{fieldGenerationStatus["identity.localNames"]}</small>}
        </div>}
        {isCommonNames && <div className="actions">
          <button type="button" className="btn secondary" onClick={() => generateField("commonNames")}>Generate common names</button>
          {fieldGenerationStatus["identity.commonNames"] && <small className="translation-status">{fieldGenerationStatus["identity.commonNames"]}</small>}
        </div>}
        {isSynonyms && <div className="actions">
          <button type="button" className="btn secondary" onClick={() => generateField("synonyms")}>Generate synonyms</button>
          {fieldGenerationStatus["identity.synonyms"] && <small className="translation-status">{fieldGenerationStatus["identity.synonyms"]}</small>}
        </div>}
        <button type="button" className="btn secondary" onClick={() => update(path, [...value, initialArrayItem(path, value)])}>Add {label}</button>
      </fieldset>;
    }

    if (isObject(value)) {
      const entries = Object.entries(value);
      const isMediaItem = typeof value.url === "string" && ["image", "audio", "video"].includes(value.resourceType);
      const localizedFieldPath = path.length >= 2 && localizedFields.has(path[path.length - 1]);
      const localizedFieldStatus = fieldGenerationStatus[path.join(".")];
      return <fieldset className="editor-fieldset" key={path.join(".")}>
        <legend>{label}</legend>
        {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
        {localizedFieldPath && <div className="actions">
          <button type="button" className="btn secondary" disabled={localizedFieldStatus === "Generating…" || localizedFieldStatus?.startsWith("Translating")} onClick={() => generateField("description", { path, fieldName: path[path.length - 1] })}>AI generate & translate this field</button>
          {localizedFieldStatus && <small className="translation-status">{localizedFieldStatus}</small>}
        </div>}
        {isMediaItem && <div className="field media-upload-field">
          <label className="media-dropzone" htmlFor={`${path.join("-")}-file`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); uploadSpeciesMedia(event.dataTransfer.files?.[0], path, value.resourceType); }}>
            <strong>Drop a {value.resourceType} here or choose from device</strong>
            <input id={`${path.join("-")}-file`} type="file"
              accept={value.resourceType === "image" ? "image/*" : value.resourceType === "audio" ? "audio/*" : "video/*"}
              disabled={Boolean(uploadingMedia)} onChange={(event) => {
                const file = event.target.files?.[0]; event.target.value = ""; uploadSpeciesMedia(file, path, value.resourceType);
              }} />
          </label>
          {uploadingMedia === path.join(".") && <small className="translation-status">Uploading…</small>}
          {value.secureUrl && <a href={value.secureUrl} target="_blank" rel="noreferrer">View uploaded {value.resourceType}</a>}
        </div>}
        {entries.length ? <div className="form-grid">{entries.map(([childKey, childValue]) => renderField(childValue, [...path, childKey], childKey))}</div> :
          <p className="muted">No fields yet.</p>}
      </fieldset>;
    }

    const inputId = path.join("-");
    if (typeof value === "boolean") {
      return <div className="field checkbox-field" key={inputId}><label htmlFor={inputId}>{label}</label>
        <input id={inputId} type="checkbox" checked={value} onChange={(event) => update(path, event.target.checked)} />
        {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
      </div>;
    }
    if (typeof value === "number") {
      return <div className="field" key={inputId}><label htmlFor={inputId}>{label}</label>
        <input id={inputId} type="number" value={value} onChange={(event) => update(path, event.target.value === "" ? null : Number(event.target.value))} />
        {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
      </div>;
    }
    if (path[path.length - 1] === "resourceType") {
      return <div className="field" key={inputId}><label htmlFor={inputId}>{label}</label>
        <select id={inputId} value={value || "image"} onChange={(event) => update(path, event.target.value)}>
          <option value="image">Image</option><option value="audio">Audio</option><option value="video">Video</option><option value="raw">Other file</option>
        </select>
        {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
      </div>;
    }
    if (path.join(".") === "system.status") {
      return <div className="field" key={inputId}><label htmlFor={inputId}>Publication status</label>
        <select id={inputId} value={value || "published"} onChange={(event) => update(path, event.target.value)}>
          <option value="published">Published (visible on the site)</option>
          <option value="draft">Draft (hidden from the site)</option>
          <option value="pending">Pending review</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
        </select>
        {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
      </div>;
    }
    if (path.join(".") === "identity.categoryName") {
      const selectedCategoryId = categories.find((category) => category._id === data.identity.categoryId || category.name?.en === value)?._id || "";
      return <div className="field" key={inputId}><label htmlFor={inputId}>{label}</label>
        <select id={inputId} value={selectedCategoryId} disabled={categoriesLoading} onChange={(event) => {
          const selected = categories.find((category) => category._id === event.target.value);
          update(["identity", "categoryId"], selected?._id || null);
          update(["identity", "categoryName"], selected?.name?.en || "");
        }}>
          <option value="">{categoriesLoading ? "Loading categories..." : "Select a category"}</option>
          {categories.map((category) => <option key={category._id} value={category._id}>
            {category.group === "explore" ? "Explore · " : "Main · "}{category.name?.en || "Unnamed category"}
          </option>)}
          {value && !categories.some((category) => category.name?.en === value) && <option value="">{value} (category not found)</option>}
        </select>
        {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
        <button type="button" className="btn secondary translate-button" onClick={() => router.push("/admin/categories")}>Add or manage categories</button>
        {!categoriesLoading && categories.length === 0 && <small className="translation-status">Add a category from Categories before selecting one.</small>}
      </div>;
    }
    const isMediaUrl = path[0] === "media" && path[path.length - 1] === "url";
    return <div className="field" key={inputId}><label htmlFor={inputId}>{isMediaUrl ? "Media URL (alternative to upload)" : label}</label>
      <input id={inputId} type={isMediaUrl ? "url" : "text"} placeholder={isMediaUrl ? "Paste a media link, or drop/choose a file above" : undefined} value={value ?? ""} onChange={(event) => {
        update(path, event.target.value);
        if (isEnglishTranslationSource) translateEnglishField(path, event.target.value);
        else if (typeof value === "string") setTranslationStatus((current) => ({ ...current, [path.join(".")]: "Source changed; translate again to refresh." }));
      }} />
      {fieldError(path) && <small className="field-error" role="alert">{fieldError(path)}</small>}
      {renderPlainTranslations(path, value)}
      {isEnglishTranslationSource && <button type="button" className="btn secondary translate-button"
        disabled={translationStatus[translationKey]?.startsWith("Translating")}
        onClick={() => translateEnglishField(path, value ?? "", true)}>
        {translationStatus[translationKey]?.startsWith("Translating") ? "Translating…" : "Translate other languages"}
      </button>}
      {translationKey && translationStatus[translationKey] && <small className="translation-status">{translationStatus[translationKey]}</small>}
    </div>;
  }

  async function save(event) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    if (!data.identity?.recordId || !data.identity?.slug) {
      setError("Record ID and slug are required.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(id ? `/api/species/${id}` : "/api/species", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      if (!response.ok) throw new Error(result.message || "Save failed");
      router.push("/admin/species");
      router.refresh();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save}>
    <div className="actions editor-actions-sticky">
      <button className="btn" disabled={busy}>{busy ? "Saving..." : id ? "Update Species" : "Save Species"}</button>
      <button type="button" className="btn secondary" onClick={() => router.back()}>Cancel</button>
    </div>
    <div className="notice">Species নাম দিয়ে AI fill চাপলে প্রযোজ্য non-media text field পূরণ করে ৮টি ভাষায় অনুবাদ তৈরি হবে। কোনো text field বদলালে তার Translate button চাপুন; সংখ্যাসূচক ও verification status মান অপরিবর্তিত থাকবে।</div>
    {error && <div className="notice">{error}</div>}
    {Object.entries(data).filter(([section]) => section !== "translations").map(([section, sectionData]) => <details className="panel editor-section" key={section} open={section === "identity" || section === "system"}>
      <summary className="section-title">{labelFor(section)}</summary>
      <div className="editor-section-content">
        {section === "identity" && <div className="actions ai-fill-actions">
          <button type="button" className="btn secondary" disabled={generating || busy} onClick={generateSpeciesRecord}>
            {generating ? "Generating and translating…" : "AI fill & translate from name"}
          </button>
          <small className="muted">Fills applicable non-media fields and generates translations for text values in all 8 supported languages. Use the field buttons below for focused common/local names, synonyms, or a specific description.</small>
        </div>}
        {section === "identity" && generationStatus && <div className="translation-status" role="status">{generationStatus}</div>}
        {isObject(sectionData)
          ? Object.entries(sectionData).filter(([key]) => !(section === "identity" && key === "categoryId")).map(([key, value]) => renderField(value, [section, key], key))
          : renderField(sectionData, [section], section)}
      </div>
    </details>)}
    <div className="actions editor-actions">
      <button className="btn" disabled={busy}>{busy ? "Saving..." : id ? "Update Species" : "Save Species"}</button>
      <button type="button" className="btn secondary" onClick={() => router.back()}>Cancel</button>
    </div>
  </form>;
}
