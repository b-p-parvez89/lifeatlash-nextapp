import mongoose from "mongoose";
const { Schema, models, model } = mongoose;

const localized = new Schema({
  en: { type: String, default: "" }, bn: { type: String, default: "" },
  hi: { type: String, default: "" }, ar: { type: String, default: "" },
  es: { type: String, default: "" }, fr: { type: String, default: "" },
  zh: { type: String, default: "" }, pt: { type: String, default: "" }
}, { _id: false });

const range = new Schema({
  min: { type: Number, default: null }, max: { type: Number, default: null },
  unit: { type: String, default: "" }
}, { _id: false });

const nameItem = new Schema({
  name: { type: String, default: "" }, language: { type: String, default: "en" },
  region: { type: String, default: "" }
}, { _id: false });

const mediaItem = new Schema({
  publicId: String, url: String, secureUrl: String,
  resourceType: { type: String, enum: ["image","video","audio","raw"], default: "image" },
  format: String, title: String, description: String, altText: String,
  category: { type: String, default: "gallery" }, thumbnailUrl: String,
  duration: Number, fileSize: Number, width: Number, height: Number,
  credit: String, license: String, sourceUrl: String, uploadedAt: { type: Date, default: Date.now }
});

const sourceItem = new Schema({
  title: String, author: String, publisher: String, url: String, doi: String,
  publicationDate: Date, accessDate: Date,
  sourceType: { type: String, enum: ["research_paper","book","website","database","government","museum","expert","other"], default: "website" },
  reliability: { type: String, enum: ["high","medium","low","unverified"], default: "unverified" },
  notes: String
});

const SpeciesSchema = new Schema({
  // 01. Core identity — applies to every organism
  identity: {
    recordId: { type: String, required: true, unique: true, trim: true, uppercase: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    kingdom: { type: String, default: "unknown" },
    lifeDomain: { type: String, enum: ["eukaryota","bacteria","archaea","unknown"], default: "unknown" },
    organismGroup: { type: String, enum: ["plant","animal","bird","mammal","reptile","amphibian","fish","insect","arachnid","crustacean","mollusc","fungus","algae","bacteria","archaea","protist","marine_life","other","unknown"], default: "unknown" },
    commonName: String, commonNameBn: String, scientificName: String,
    scientificNameVerified: { type: Boolean, default: false },
    localNames: [nameItem], commonNames: [nameItem], synonyms: [String],
    shortDescription: localized, fullDescription: localized,
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    categoryName: String, subCategory: String, tags: [String], keywords: [String],
    discoveryYear: String, discoveredBy: String, describedBy: String, namingAuthority: String,
    recordType: { type: String, enum: ["species","subspecies","variety","hybrid","breed","cultivar","other"], default: "species" },
    originType: { type: String, enum: ["native","introduced","endemic","domesticated","cultivated","migratory","unknown"], default: "unknown" }
  },

  // 02. Taxonomy — shared biological classification
  taxonomy: {
    domain: String, superKingdom: String, kingdom: String, subKingdom: String,
    superPhylum: String, phylum: String, division: String, subPhylum: String,
    class: String, subClass: String, superOrder: String, order: String,
    subOrder: String, infraOrder: String, family: String, subFamily: String,
    tribe: String, genus: String, subGenus: String, species: String,
    subSpecies: String, variety: String, form: String, clade: String,
    taxonomicAuthority: String, taxonomicSource: String,
    taxonomicStatus: { type: String, enum: ["accepted","synonym","unresolved","unknown"], default: "unknown" },
    taxonomicNotes: String
  },

  // 03. Physical / morphology — cross-organism descriptors
  morphology: {
    bodyPlan: String, size: range, length: range, height: range, weight: range,
    width: range, wingspan: range, color: [String], pattern: String, texture: String,
    shape: String, symmetry: String, bodyCovering: String, appendages: [String],
    distinctiveFeatures: [String], sexualDimorphism: String, morphologyDescription: localized,
    lifespan: { type: String, default: "unknown" }
  },

  // 04. Habitat, range and geography
  habitat: {
    nativeRegions: [String], nativeCountries: [String], distributionCountries: [String],
    endemicRegions: [String], bangladeshRegions: [String], bangladeshDistricts: [String],
    habitatTypes: [String], naturalHabitat: localized, ecosystem: [String],
    terrestrialAquatic: String, freshwaterSaltwater: String, depthRange: range,
    altitude: range, temperatureRange: range, annualRainfall: range, climateTypes: [String],
    soilTypes: [String], soilPH: range, sunlightRequirement: String,
    waterRequirement: String, humidityRequirement: String,
    latitude: Number, longitude: Number, geographicNotes: String,
    migrationRange: String, migratoryStatus: String
  },

  // 05. Behaviour and life cycle
  lifeCycle: {
    lifeCycleStages: [String], growthRate: String, maturityAge: String,
    breedingSeason: [String], floweringSeason: [String], fruitingSeason: [String],
    reproductionMode: [String], matingSystem: String, gestationPeriod: String,
    incubationPeriod: String, metamorphosis: String, pollinationType: [String],
    pollinators: [String], seedDispersal: [String], migrationPattern: String,
    hibernation: String, aestivation: String, dormancy: String,
    activityPattern: String, socialStructure: String, territorialBehaviour: String,
    communication: [String], feedingBehaviour: String, lifeCycleNotes: localized
  },

  // 06. Diet and nutrition
  diet: {
    dietType: { type: String, default: "unknown" },
    foodSources: [String], prey: [String], predators: [String],
    feedingMethod: String, feedingFrequency: String, trophicLevel: String,
    foodWebRole: String, nutritionalComposition: localized,
    humanEdibility: { type: String, default: "unknown" }, edibleParts: [String],
    foodPreparation: localized, dietNotes: localized
  },

  // 07. Care, cultivation and husbandry
  care: {
    domesticated: { type: String, default: "unknown" },
    cultivationSuitable: { type: String, default: "unknown" },
    petSuitable: { type: String, default: "unknown" },
    captiveCare: localized, plantingMethod: localized, plantingSeason: [String],
    soilNeeds: String, wateringFrequency: String, sunlightNeeds: String,
    temperatureNeeds: range, humidityNeeds: String, spaceRequirements: String,
    enclosureRequirements: localized, dietInCaptivity: localized,
    enrichmentNeeds: localized, handlingGuidance: localized,
    commonDiseases: [String], commonPests: [String], healthCareNotes: localized,
    careDifficulty: { type: String, default: "unknown" }, careWarnings: localized
  },

  // 08. Uses, ecosystem services and human relationships
  uses: {
    economicImportance: localized, foodUses: localized, medicinalTraditionalUses: localized,
    reportedBenefits: localized, evidenceLevel: { type: String, default: "unknown" },
    timberUses: localized, industrialUses: localized, ornamentalUses: localized,
    agriculturalUses: localized, scientificUses: localized, culturalUses: localized,
    ecosystemServices: localized, otherUses: localized, useWarnings: localized
  },

  // 09. Safety, toxicity and conservation risk
  safety: {
    toxicityStatus: { type: String, enum: ["toxic","non_toxic","potentially_toxic","unknown"], default: "unknown" },
    toxicityLevel: { type: String, default: "unknown" }, venomous: { type: String, default: "unknown" },
    poisonous: { type: String, default: "unknown" }, dangerousToHumans: { type: String, default: "unknown" },
    dangerousToPets: { type: String, default: "unknown" }, toxicParts: [String],
    toxicCompounds: [String], venomDetails: localized, affectedOrganisms: [String],
    symptoms: localized, exposureRoutes: [String], firstAidGuidance: localized,
    safetyPrecautions: localized, safetyWarning: localized, safetyVerified: { type: Boolean, default: false }
  },

  // 10. Ecology and conservation
  ecology: {
    ecologicalRole: localized, wildlifeInteractions: [String], associatedSpecies: [String],
    biodiversityImportance: localized, keystoneSpecies: { type: String, default: "unknown" },
    ecosystemEngineer: { type: String, default: "unknown" }, invasiveStatus: { type: String, default: "unknown" },
    conservationStatus: { type: String, default: "unknown" }, conservationAuthority: String,
    conservationAssessmentYear: Number, populationTrend: String, populationEstimate: String,
    majorThreats: [String], conservationActions: localized, ecologicalNotes: localized
  },

  // 11. Media — store files in Cloudinary, metadata in MongoDB
  media: {
    coverImage: { type: mediaItem, default: null }, images: [mediaItem], gallery: [mediaItem],
    habitatImages: [mediaItem], anatomyImages: [mediaItem], lifeStageImages: [mediaItem],
    videos: [mediaItem], audios: [mediaItem], documents: [mediaItem], externalMedia: [mediaItem]
  },

  // 12. Identification and AI
  identification: {
    identifyingFeatures: [String], identificationGuide: localized,
    distinguishingFeatures: [String], similarSpecies: [{
      species: { type: Schema.Types.ObjectId, ref: "Species" }, reason: String, differences: String
    }],
    identificationKeywords: [String], aiIdentificationEligible: { type: Boolean, default: true },
    aiIdentificationNotes: String, identificationConfidence: { type: Number, min: 0, max: 100, default: null }
  },

  // 13. Seasonal / time-based observations
  seasonal: {
    springActivity: String, summerActivity: String, rainySeasonActivity: String,
    autumnActivity: String, winterActivity: String, activeMonths: [Number],
    breedingMonths: [Number], floweringMonths: [Number], fruitingMonths: [Number],
    migrationMonths: [Number], seasonalNotes: localized
  },

  // 14. Cultural and historical context
  cultural: {
    culturalSignificance: localized, historicalImportance: localized,
    traditionalKnowledge: localized, folklore: localized, religiousSignificance: localized,
    indigenousKnowledgeNotes: localized, regionalTraditions: [String],
    culturalRegions: [String], historicalNotes: String
  },

  // 15. References and verification
  verification: {
    sources: [sourceItem], verified: { type: Boolean, default: false },
    verificationStatus: { type: String, default: "unverified" },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    verifiedAt: Date, lastVerifiedAt: Date,
    confidenceScore: { type: Number, min: 0, max: 100, default: null },
    verificationNotes: localized, taxonomyVerified: { type: Boolean, default: false },
    identificationVerified: { type: Boolean, default: false },
    safetyVerified: { type: Boolean, default: false }, claimsVerified: { type: Boolean, default: false }
  },

  // 16. SEO and publishing workflow
  seo: {
    metaTitle: String, metaDescription: String, metaKeywords: [String],
    canonicalUrl: String, ogImage: String, seoIndex: { type: Boolean, default: true },
    structuredDataEnabled: { type: Boolean, default: true }
  },
  // Per-field translations for scalar text and list values; media is kept outside this map.
  translations: { type: Schema.Types.Mixed, default: {} },
  system: {
    status: { type: String, enum: ["draft","pending","published","rejected","archived"], default: "published", index: true },
    isFeatured: { type: Boolean, default: false }, isVerified: { type: Boolean, default: false },
    isPopular: { type: Boolean, default: false },
    createdBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    publishedBy: { type: Schema.Types.ObjectId, ref: "Admin", default: null },
    publishedAt: Date, archivedAt: Date, version: { type: Number, default: 1 },
    revisionNotes: String, viewCount: { type: Number, default: 0, min: 0 },
    favoriteCount: { type: Number, default: 0, min: 0 }, shareCount: { type: Number, default: 0, min: 0 },
    scanCount: { type: Number, default: 0, min: 0 }, displayOrder: { type: Number, default: 0 },
    internalNotes: String
  },
  customFields: { type: Map, of: Schema.Types.Mixed, default: {} }
}, { timestamps: true, versionKey: false, minimize: false, collection: "species" });

SpeciesSchema.index({ "identity.commonName": "text", "identity.commonNameBn": "text", "identity.scientificName": "text" });
SpeciesSchema.index({ "identity.organismGroup": 1, "system.status": 1 });
SpeciesSchema.index({ "taxonomy.family": 1, "taxonomy.genus": 1 });
SpeciesSchema.index({ "system.status": 1, "system.isFeatured": -1 });
SpeciesSchema.index({ "system.status": 1, "system.isFeatured": -1, "identity.commonName": 1 });
SpeciesSchema.index({ "identity.categoryId": 1, "system.status": 1, "identity.commonName": 1 });
SpeciesSchema.index({ "system.status": 1, updatedAt: -1 });

// Replace the cached dev model when a field changes shape (for example String to localized subdocument).
const cachedVerificationNotes = models.Species?.schema.path("verification.verificationNotes");
if (cachedVerificationNotes?.instance === "String") mongoose.deleteModel("Species");

export default models.Species || model("Species", SpeciesSchema);
