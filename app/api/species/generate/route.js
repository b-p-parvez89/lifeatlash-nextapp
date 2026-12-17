import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const maxDuration = 250;

const REQUEST_TIMEOUT_MS = 210000;
const instructions = `Create a concise, factual species record from the supplied organism name. Return only one JSON object, with no markdown or commentary. Fill every listed applicable field. Use empty strings, [], null, or unknown where information is not reliably known. Keep descriptions under 25 words and arrays to at most 3 items. Use these sections and fields only:
identity: kingdom, lifeDomain, organismGroup, commonName, commonNameBn, scientificName, recordType, originType, localNames[{name,language,region}], commonNames[{name,language,region}], synonyms[], subCategory, discoveryYear, discoveredBy, describedBy, namingAuthority, tags[], keywords[], shortDescription{en}, fullDescription{en}
taxonomy: domain, superKingdom, kingdom, subKingdom, superPhylum, phylum, division, subPhylum, class, subClass, superOrder, order, subOrder, infraOrder, family, subFamily, tribe, genus, subGenus, species, subSpecies, variety, form, clade, taxonomicAuthority, taxonomicSource, taxonomicStatus, taxonomicNotes
morphology: bodyPlan, size{min,max,unit}, length{min,max,unit}, height{min,max,unit}, weight{min,max,unit}, width{min,max,unit}, wingspan{min,max,unit}, color[], pattern, texture, shape, symmetry, bodyCovering, appendages[], distinctiveFeatures[], sexualDimorphism, morphologyDescription{en}, lifespan
habitat: nativeRegions[], nativeCountries[], distributionCountries[], endemicRegions[], bangladeshRegions[], bangladeshDistricts[], habitatTypes[], naturalHabitat{en}, ecosystem[], terrestrialAquatic, freshwaterSaltwater, depthRange{min,max,unit}, altitude{min,max,unit}, temperatureRange{min,max,unit}, annualRainfall{min,max,unit}, climateTypes[], soilTypes[], soilPH{min,max,unit}, sunlightRequirement, waterRequirement, humidityRequirement, latitude, longitude, geographicNotes, migrationRange, migratoryStatus
lifeCycle: lifeCycleStages[], growthRate, maturityAge, seedMaturityPeriod, germinationPeriod, breedingSeason[], floweringSeason[], fruitingSeason[], reproductionMode[], matingSystem, gestationPeriod, incubationPeriod, metamorphosis, pollinationType[], pollinators[], seedDispersal[], migrationPattern, hibernation, aestivation, dormancy, activityPattern, socialStructure, territorialBehaviour, communication[], feedingBehaviour, lifeCycleNotes{en}
diet: dietType, foodSources[], prey[], predators[], feedingMethod, feedingFrequency, trophicLevel, foodWebRole, nutritionalComposition{en}, humanEdibility, edibleParts[], foodPreparation{en}, dietNotes{en}
care: domesticated, cultivationSuitable, petSuitable, captiveCare{en}, plantingMethod{en}, plantingSeason[], soilNeeds, wateringFrequency, sunlightNeeds, temperatureNeeds{min,max,unit}, humidityNeeds, spaceRequirements, enclosureRequirements{en}, dietInCaptivity{en}, enrichmentNeeds{en}, handlingGuidance{en}, commonDiseases[], commonPests[], healthCareNotes{en}, careDifficulty, careWarnings{en}
uses: economicImportance{en}, foodUses{en}, medicinalTraditionalUses{en}, reportedBenefits{en}, evidenceLevel, timberUses{en}, industrialUses{en}, ornamentalUses{en}, agriculturalUses{en}, scientificUses{en}, culturalUses{en}, ecosystemServices{en}, otherUses{en}, useWarnings{en}
safety: toxicityStatus, toxicityLevel, venomous, poisonous, dangerousToHumans, dangerousToPets, toxicParts[], toxicCompounds[], venomDetails{en}, symptoms{en}, exposureRoutes[], firstAidGuidance{en}, safetyPrecautions{en}, safetyWarning{en}
ecology: ecologicalRole{en}, wildlifeInteractions[], associatedSpecies[], biodiversityImportance{en}, keystoneSpecies, ecosystemEngineer, invasiveStatus, conservationStatus, conservationAuthority, conservationAssessmentYear, populationTrend, populationEstimate, majorThreats[], conservationActions{en}, ecologicalNotes{en}
identification: identifyingFeatures[], identificationGuide{en}, distinguishingFeatures[], identificationKeywords[]
seasonal: springActivity, summerActivity, rainySeasonActivity, autumnActivity, winterActivity, activeMonths[], breedingMonths[], floweringMonths[], fruitingMonths[], migrationMonths[], seasonalNotes{en}
cultural: culturalSignificance{en}, historicalImportance{en}, traditionalKnowledge{en}, folklore{en}, religiousSignificance{en}, indigenousKnowledgeNotes{en}, regionalTraditions[], culturalRegions[], historicalNotes
verification: sources[], verified false, verificationStatus unverified, verifiedBy null, verifiedAt null, lastVerifiedAt null, confidenceScore null, verificationNotes, taxonomyVerified false, identificationVerified false, safetyVerified false, claimsVerified false; do not invent sources, reviewer identity, or completed verification
seo: metaTitle, metaDescription, metaKeywords[]
Use only valid enum values where applicable: lifeDomain eukaryota|bacteria|archaea|unknown; organismGroup plant|animal|bird|mammal|reptile|amphibian|fish|insect|arachnid|crustacean|mollusc|fungus|algae|bacteria|archaea|protist|marine_life|other|unknown; taxonomicStatus accepted|synonym|unresolved|unknown; recordType species|subspecies|variety|hybrid|breed|cultivar|other; originType native|introduced|endemic|domesticated|cultivated|migratory|unknown; toxicityStatus toxic|non_toxic|potentially_toxic|unknown. Other status fields should use concise values or unknown. Do not guess measurements, safety claims, conservation status, medicinal benefits, local distributions, or cultural knowledge. Use null for unknown numbers, [] for unknown lists, empty strings for unknown text, and unknown for uncertain enum fields. Keep descriptions short. Do not include media or fabricate sources, reviewer identity, citations, or completed verification.`;

const targetLanguages = ["bn", "hi", "ar", "fr", "es", "zh", "pt"];
const localizedFieldNames = new Set([
  "shortDescription", "fullDescription", "morphologyDescription", "naturalHabitat", "lifeCycleNotes",
  "nutritionalComposition", "foodPreparation", "dietNotes", "captiveCare", "plantingMethod",
  "enclosureRequirements", "dietInCaptivity", "enrichmentNeeds", "handlingGuidance", "healthCareNotes",
  "careWarnings", "economicImportance", "foodUses", "medicinalTraditionalUses", "reportedBenefits",
  "timberUses", "industrialUses", "ornamentalUses", "agriculturalUses", "scientificUses", "culturalUses",
  "ecosystemServices", "otherUses", "useWarnings", "venomDetails", "symptoms", "firstAidGuidance",
  "safetyPrecautions", "safetyWarning", "ecologicalRole", "biodiversityImportance", "conservationActions",
  "ecologicalNotes", "identificationGuide", "seasonalNotes", "culturalSignificance", "historicalImportance", "verificationNotes",
  "traditionalKnowledge", "folklore", "religiousSignificance", "indigenousKnowledgeNotes",
]);

function parseModelJson(content) {
  const output = typeof content === "string"
    ? content
    : Array.isArray(content) ? content.map((part) => part.text || "").join("") : "";
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI did not return a complete JSON response. Try again.");
  return JSON.parse(output.slice(start, end + 1));
}

function normalizeGeneratedData(value, path = []) {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return normalizeGeneratedData(JSON.parse(trimmed), path);
      } catch {
        // Preserve the text when it is not a complete encoded JSON value.
      }
    }
    if (localizedFieldNames.has(path[path.length - 1])) return { en: value };
    return value;
  }
  if (Array.isArray(value)) return value.map((item, index) => normalizeGeneratedData(item, [...path, index]));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      normalizeGeneratedData(item, [...path, key]),
    ]));
  }
  return value;
}

function parseToolArguments(choice, toolName) {
  const toolCall = choice?.message?.tool_calls?.find((call) => call.function?.name === toolName);
  if (toolCall?.function?.arguments) {
    try {
      return typeof toolCall.function.arguments === "string"
        ? JSON.parse(toolCall.function.arguments)
        : toolCall.function.arguments;
    } catch {
      if (choice.finish_reason === "length") {
        throw new Error("The AI reached its output limit before finishing the record. Try again.");
      }
      throw new Error("The AI returned invalid structured data. Please try again.");
    }
  }
  if (choice?.finish_reason === "length") {
    throw new Error("The AI reached its output limit before finishing the record. Try again.");
  }
  try {
    return parseModelJson(choice?.message?.content);
  } catch {
    throw new Error(`The AI did not return the requested structured result${choice?.finish_reason ? ` (${choice.finish_reason})` : ""}. Please try again.`);
  }
}

function isTranslatablePath(path) {
  if (!path.length || ["media", "system", "translations"].includes(path[0])) return false;
  const key = String(path[path.length - 1]);
  if (/^(recordId|slug|scientificName|commonNameBn|doi|url|canonicalUrl|ogImage|publicId|secureUrl|sourceUrl|categoryId|language|verifiedBy|createdBy|updatedBy|publishedBy)$/i.test(key)) return false;
  return !(path[0] === "identity" && ["localNames", "commonNames"].includes(path[1]) && key === "name");
}

function collectTranslatableText(value, path = [], result = {}) {
  if (typeof value === "string") {
    if (value.trim() && isTranslatablePath(path)) result[path.join(".")] = value;
    return result;
  }
  if (!value || typeof value !== "object") return result;
  if (!Array.isArray(value) && typeof value.en === "string") {
    if (value.en.trim() && isTranslatablePath(path)) result[path.join(".")] = value.en;
    return result;
  }
  if (Array.isArray(value)) value.forEach((item, index) => collectTranslatableText(item, [...path, index], result));
  else for (const [key, item] of Object.entries(value)) {
    if (["bn", "hi", "ar", "es", "fr", "zh", "pt"].includes(key) && path.length && typeof item === "string") continue;
    collectTranslatableText(item, [...path, key], result);
  }
  return result;
}

function setAtPath(source, path, value) {
  const [head, ...tail] = path;
  if (!tail.length) source[head] = value;
  else {
    if (!source[head] || typeof source[head] !== "object") source[head] = /^\d+$/.test(tail[0]) ? [] : {};
    setAtPath(source[head], tail, value);
  }
}

async function translateTextBatch(texts) {
  const paths = Object.keys(texts);
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-lightning:free",
      messages: [
        { role: "system", content: "Translate each supplied English text faithfully into Bengali (bn), Hindi (hi), Arabic (ar), French (fr), Spanish (es), Simplified Chinese (zh), and Portuguese (pt). Preserve names, scientific terms, numeric values, and meaning. Return one complete translation object for every exact key." },
        { role: "user", content: `Translate these fields and return JSON:\\n${JSON.stringify(texts)}` },
      ],
      tools: [{
        type: "function",
        function: {
          name: "submit_translations",
          description: "Return translations for each supplied field key.",
          parameters: {
            type: "object",
            properties: Object.fromEntries(paths.map((path) => [path, {
              type: "object", properties: Object.fromEntries(targetLanguages.map((language) => [language, { type: "string" }])),
              required: targetLanguages, additionalProperties: false,
            }])),
            required: paths, additionalProperties: false,
          },
        },
      }],
      tool_choice: { type: "function", function: { name: "submit_translations" } },
      parallel_tool_calls: false,
      reasoning: { enabled: false },
      temperature: 0.2,
      max_tokens: 4500,
    }),
    signal: AbortSignal.timeout(90000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || "Translation request failed.");
  return parseToolArguments(result.choices?.[0], "submit_translations");
}

async function translateLocalizedText(data) {
  const entries = Object.entries(collectTranslatableText(data));
  if (!entries.length) return "No text fields needed translation.";
  data.translations = data.translations || {};
  let missing = false;
  for (let index = 0; index < entries.length; index += 12) {
    const batch = Object.fromEntries(entries.slice(index, index + 12));
    const translated = await translateTextBatch(batch);
    for (const [path, localized] of Object.entries(translated)) {
      if (!localized || typeof localized !== "object") { missing = true; continue; }
      const complete = { en: batch[path] };
      for (const language of targetLanguages) {
        if (typeof localized[language] === "string" && localized[language].trim()) complete[language] = localized[language];
        else missing = true;
      }
      const parts = path.split(".");
      setAtPath(data.translations, parts, complete);
      const current = dataAtPath(data, parts);
      if (current && typeof current === "object" && !Array.isArray(current) && typeof current.en === "string") {
        setAtPath(data, parts, { ...current, ...complete });
      }
    }
  }
  if (!data.identity.commonNameBn && data.translations.identity?.commonName?.bn) data.identity.commonNameBn = data.translations.identity.commonName.bn;
  return missing ? "Some text fields could not be translated; review the missing languages." : "";
}

function dataAtPath(source, path) {
  return path.reduce((current, key) => current?.[key], source);
}

function plainText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

async function searchCommons(query, mediaType) {
  try {
    const searchTerm = mediaType === "video" ? `${query} filetype:video` : query;
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: searchTerm,
      gsrnamespace: "6",
      gsrlimit: "6",
      prop: "imageinfo",
      iiprop: "url|mime|size|dimensions|timestamp|extmetadata",
      iiextmetadatafilter: "LicenseShortName|UsageTerms|Artist|Credit|ImageDescription",
      iiurlwidth: "700",
      format: "json",
      formatversion: "2",
    });
    const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: { "User-Agent": "LifeAtlasAdmin/1.0 (species media lookup)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return [];
    const result = await response.json();
    return (result.query?.pages || []).flatMap((page) => {
      const info = page.imageinfo?.[0];
      if (!info) return [];
      const isVideo = info.mime?.startsWith("video/");
      if (mediaType === "video" ? !isVideo : !info.mime?.startsWith("image/")) return [];
      const metadata = info.extmetadata || {};
      const title = page.title?.replace(/^File:/, "") || "";
      const sourceUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title || "")}`;
      const url = mediaType === "video" ? info.url : (info.thumburl || info.url);
      return [{
        publicId: "",
        url,
        secureUrl: url,
        resourceType: mediaType,
        format: title.includes(".") ? title.split(".").pop().toLowerCase() : "",
        title,
        description: plainText(metadata.ImageDescription?.value || ""),
        altText: title,
        category: mediaType === "video" ? "video" : "external",
        thumbnailUrl: info.thumburl || "",
        duration: null,
        fileSize: info.size || null,
        width: info.width || null,
        height: info.height || null,
        credit: plainText(metadata.Credit?.value || metadata.Artist?.value || ""),
        license: plainText(metadata.UsageTerms?.value || metadata.LicenseShortName?.value || ""),
        sourceUrl,
        uploadedAt: info.timestamp || "",
      }];
    }).slice(0, 4);
  } catch {
    return [];
  }
}

async function findSpeciesMedia(query) {
  const [images, videos] = await Promise.all([
    searchCommons(query, "image"),
    searchCommons(query, "video"),
  ]);
  return { images, videos };
}

export async function POST(request) {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!process.env.OPENROUTER_API_KEY) {
    return NextResponse.json({ message: "Add OPENROUTER_API_KEY to .env.local to use AI record generation." }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }

  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const organismGroup = typeof body?.organismGroup === "string" ? body.organismGroup : "unknown";
  if (!name || name.length > 200) {
    return NextResponse.json({ message: "Enter a common or scientific name (up to 200 characters)." }, { status: 400 });
  }

  try {
    const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-lightning:free",
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: `Organism name: ${name}\nSelected group: ${organismGroup}\nReturn the record as JSON.` },
        ],
        tools: [{
          type: "function",
          function: {
            name: "submit_species_record",
            description: "Return the factual species record as structured arguments.",
            parameters: {
              type: "object",
              properties: Object.fromEntries([
                "identity", "taxonomy", "morphology", "habitat", "lifeCycle", "diet", "care", "uses", "safety", "ecology", "identification", "seasonal", "cultural", "verification", "seo",
              ].map((section) => [section, { type: "object", additionalProperties: true }])),
              required: ["identity", "taxonomy", "morphology", "habitat", "lifeCycle", "diet", "care", "uses", "safety", "ecology", "identification", "seasonal", "cultural", "verification", "seo"],
              additionalProperties: true,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "submit_species_record" } },
        parallel_tool_calls: false,
        reasoning: { enabled: false },
        temperature: 0.2,
        max_tokens: 12000,
      }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json({ message: result.error?.message || "AI record generation failed." }, { status: 502 });
    }

    const modelData = parseToolArguments(result.choices?.[0], "submit_species_record");
    if (!modelData || typeof modelData !== "object" || Array.isArray(modelData)) {
      throw new Error("The AI returned an invalid species record. Try again.");
    }
    const data = normalizeGeneratedData(modelData);
    const mediaPromise = findSpeciesMedia(name);
    let warning = "";
    try {
      warning = await translateLocalizedText(data);
    } catch (translationError) {
      const reason = translationError.name === "TimeoutError" || translationError.name === "AbortError"
        ? "The translation model took too long. Generated English fields were kept."
        : `Automatic translation did not complete: ${translationError.message}`;
      warning = `Record generated, but ${reason}`;
    }
    const media = await mediaPromise;
    if (media.images.length || media.videos.length) {
      data.media = {
        ...(data.media || {}),
        ...(media.images.length ? {
          coverImage: media.images[0],
          images: media.images,
          gallery: media.images,
          externalMedia: media.images,
        } : {}),
        ...(media.videos.length ? { videos: media.videos } : {}),
      };
    }
    return NextResponse.json({
      data,
      warning,
      mediaFound: { images: media.images.length, videos: media.videos.length },
      model: result.model || process.env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-lightning:free",
    });
  } catch (error) {
    const message = error.name === "TimeoutError" || error.name === "AbortError"
      ? "The AI model took too long to generate this record. Please try again."
      : error.message || "AI record generation failed.";
    return NextResponse.json({ message }, { status: 502 });
  }
}
