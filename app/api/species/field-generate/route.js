import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const maxDuration = 100;

const localizedFields = new Set([
  "shortDescription", "fullDescription", "morphologyDescription", "naturalHabitat", "lifeCycleNotes",
  "nutritionalComposition", "foodPreparation", "dietNotes", "captiveCare", "plantingMethod",
  "enclosureRequirements", "dietInCaptivity", "enrichmentNeeds", "handlingGuidance", "healthCareNotes",
  "careWarnings", "economicImportance", "foodUses", "medicinalTraditionalUses", "reportedBenefits",
  "timberUses", "industrialUses", "ornamentalUses", "agriculturalUses", "scientificUses", "culturalUses",
  "ecosystemServices", "otherUses", "useWarnings", "venomDetails", "symptoms", "firstAidGuidance",
  "safetyPrecautions", "safetyWarning", "ecologicalRole", "biodiversityImportance", "conservationActions",
  "ecologicalNotes", "identificationGuide", "seasonalNotes", "culturalSignificance", "historicalImportance",
  "traditionalKnowledge", "folklore", "religiousSignificance", "indigenousKnowledgeNotes", "verificationNotes",
]);

function toolSchema(field) {
  if (field === "commonNames") {
    return {
      name: "generate_common_names",
      description: "Generate the organism's common names in supported languages.",
      parameters: {
        type: "object",
        properties: {
          commonName: { type: "string" },
          commonNameBn: { type: "string" },
          commonNames: {
            type: "array",
            items: {
              type: "object",
              properties: { name: { type: "string" }, language: { type: "string" }, region: { type: "string" } },
              required: ["name", "language", "region"],
              additionalProperties: false,
            },
          },
        },
        required: ["commonNames"],
        additionalProperties: false,
      },
    };
  }
  if (field === "localNames") {
    return {
      name: "generate_local_names",
      description: "Return known local names for the requested region and language.",
      parameters: {
        type: "object",
        properties: {
          names: {
            type: "array",
            items: {
              type: "object",
              properties: { name: { type: "string" }, language: { type: "string" }, region: { type: "string" } },
              required: ["name", "language", "region"],
              additionalProperties: false,
            },
          },
        },
        required: ["names"],
        additionalProperties: false,
      },
    };
  }
  if (field === "synonyms") {
    return {
      name: "generate_synonyms",
      description: "Return established scientific synonyms only.",
      parameters: { type: "object", properties: { synonyms: { type: "array", items: { type: "string" } } }, required: ["synonyms"], additionalProperties: false },
    };
  }
  return {
    name: "generate_description",
    description: "Write a factual description for the requested species field.",
    parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"], additionalProperties: false },
  };
}

export async function POST(request) {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  if (!process.env.OPENROUTER_API_KEY) {
    return NextResponse.json({ message: "Add OPENROUTER_API_KEY to .env.local to use AI field generation." }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }

  const field = body?.field;
  const name = typeof body?.scientificName === "string" && body.scientificName.trim()
    ? body.scientificName.trim()
    : typeof body?.commonName === "string" ? body.commonName.trim() : "";
  const organismGroup = typeof body?.organismGroup === "string" ? body.organismGroup : "unknown";
  if (!name) return NextResponse.json({ message: "Enter a scientific or common name first." }, { status: 400 });
  if (!["commonNames", "localNames", "synonyms"].includes(field) && !(field === "description" && localizedFields.has(body?.fieldName))) {
    return NextResponse.json({ message: "Unsupported field generation request." }, { status: 400 });
  }
  if (field === "localNames" && (!String(body.region || "").trim() || !String(body.language || "").trim())) {
    return NextResponse.json({ message: "Enter a region and language for local name lookup." }, { status: 400 });
  }

  const tool = toolSchema(field);
  let task;
  if (field === "commonNames") {
    const region = String(body.region || "").trim();
    const language = String(body.language || "").trim();
    task = region && language
      ? `Return established common name(s) for this organism used in ${region}, in ${language}. Return no more than 3 names, each with exact language and region. If unknown, return an empty array. Organism: ${name}. Group: ${organismGroup}.`
      : `Generate the established English common name and Bengali common name, plus equivalents in Hindi (hi), Arabic (ar), French (fr), Spanish (es), Simplified Chinese (zh), and Portuguese (pt). Put English and Bengali values in commonName/commonNameBn and list all known names in commonNames with language and region. Leave unknown values empty. Organism: ${name}. Group: ${organismGroup}.`;
  } else if (field === "localNames") {
    task = `Find the established local name(s) used in region/country "${String(body.region).trim()}" and language "${String(body.language).trim()}". Return no more than 3 distinct names, each with the exact language and region. If unknown, return an empty names array. Organism: ${name}. Group: ${organismGroup}.`;
  } else if (field === "synonyms") {
    task = `Return up to 8 established scientific synonyms for this organism. Do not return common names, spelling guesses, or invented synonyms. If no reliable synonym is known, return an empty array. Organism: ${name}. Group: ${organismGroup}.`;
  } else {
    task = `Write a concise, factual ${body.fieldName} for this organism in English. Do not invent facts; return an empty string if the field cannot be completed reliably. Organism: ${name}. Group: ${organismGroup}.`;
  }

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "nvidia/nemotron-3.5-lightning:free",
        messages: [
          { role: "system", content: "Return only the requested structured result. Be factual, preserve scientific nomenclature, and do not fabricate unknown information." },
          { role: "user", content: task },
        ],
        tools: [{ type: "function", function: tool }],
        tool_choice: { type: "function", function: { name: tool.name } },
        parallel_tool_calls: false,
        reasoning: { enabled: false },
        temperature: 0.2,
        max_tokens: field === "description" ? 700 : 1800,
      }),
      signal: AbortSignal.timeout(60000),
    });
    const result = await response.json();
    if (!response.ok) return NextResponse.json({ message: result.error?.message || "AI field generation failed." }, { status: 502 });
    const toolCall = result.choices?.[0]?.message?.tool_calls?.find((call) => call.function?.name === tool.name);
    if (!toolCall?.function?.arguments) return NextResponse.json({ message: "The AI did not return this field. Try again." }, { status: 502 });
    const data = typeof toolCall.function.arguments === "string" ? JSON.parse(toolCall.function.arguments) : toolCall.function.arguments;
    return NextResponse.json({ data });
  } catch (error) {
    const message = error.name === "TimeoutError" || error.name === "AbortError"
      ? "The AI took too long to generate this field. Please try again."
      : error.message || "AI field generation failed.";
    return NextResponse.json({ message }, { status: 502 });
  }
}
