import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const maxDuration = 120;

const languages = ["bn", "hi", "ar", "fr", "es", "zh", "pt"];

function parseTranslations(choice) {
  const toolCall = choice?.message?.tool_calls?.find((call) => call.function?.name === "submit_translations");
  if (toolCall?.function?.arguments) {
    return typeof toolCall.function.arguments === "string"
      ? JSON.parse(toolCall.function.arguments)
      : toolCall.function.arguments;
  }
  const content = choice?.message?.content;
  const output = typeof content === "string"
    ? content
    : Array.isArray(content) ? content.map((part) => part.text || "").join("") : "";
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI did not return translations. Please try again.");
  return JSON.parse(output.slice(start, end + 1));
}

export async function POST(request) {
  if (!(await getSession())) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.OPENROUTER_API_KEY) {
    return NextResponse.json({ message: "Add OPENROUTER_API_KEY to .env.local to enable free-model translation." }, { status: 503 });
  }

  let text;
  try {
    ({ text } = await request.json());
  } catch {
    return NextResponse.json({ message: "Invalid request body." }, { status: 400 });
  }
  if (typeof text !== "string" || !text.trim() || text.length > 8000) {
    return NextResponse.json({ message: "Text must contain 1 to 8000 characters." }, { status: 400 });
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
          {
            role: "system",
            content: "Translate faithfully into Bengali (bn), Hindi (hi), Arabic (ar), French (fr), Spanish (es), Simplified Chinese (zh), and Portuguese (pt). Preserve meaning, names, scientific terms, and formatting. Do not add facts. Return a string translation for every requested language.",
          },
          { role: "user", content: `Translate this text into all requested languages:\n\n${text}` },
        ],
        tools: [{
          type: "function",
          function: {
            name: "submit_translations",
            description: "Return one translation for each requested language.",
            parameters: {
              type: "object",
              properties: Object.fromEntries(languages.map((language) => [language, { type: "string" }])),
              required: languages,
              additionalProperties: false,
            },
          },
        }],
        tool_choice: { type: "function", function: { name: "submit_translations" } },
        parallel_tool_calls: false,
        reasoning: { enabled: false },
        temperature: 0.2,
        max_tokens: 2500,
      }),
      signal: AbortSignal.timeout(90000),
    });
    const result = await upstream.json();
    if (!upstream.ok) {
      return NextResponse.json({ message: result.error?.message || "AI translation request failed." }, { status: 502 });
    }

    const translations = parseTranslations(result.choices?.[0]);
    if (!languages.every((language) => typeof translations[language] === "string" && translations[language].trim())) {
      throw new Error("The AI response did not include all requested translations.");
    }
    return NextResponse.json({ translations });
  } catch (error) {
    const message = error.name === "TimeoutError" || error.name === "AbortError"
      ? "The translation model took too long. Please try again."
      : error.message || "AI translation failed.";
    return NextResponse.json({ message }, { status: 502 });
  }
}
