import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import Category from "@/models/Category";
import { defaultCategories } from "@/lib/default-categories";

const targetLanguages = ["ar", "fr", "hi", "es", "zh", "pt"];

export async function POST() {
  if (!(await getSession())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  try {
    await connectDB();
    const existingCategories = await Promise.all(defaultCategories.map(async (item) =>
      await Category.findOne({ key: item.key }) || await Category.findOne({ "name.en": item.en }),
    ));
    const needsTranslations = defaultCategories.some((_, index) =>
      !targetLanguages.every((language) => existingCategories[index]?.name?.[language]?.trim()),
    );

    if (!needsTranslations) {
      let updated = 0;
      for (let index = 0; index < defaultCategories.length; index += 1) {
        const category = existingCategories[index];
        if (!category) continue;
        category.key = defaultCategories[index].key;
        category.group = defaultCategories[index].group;
        await category.save();
        updated += 1;
      }
      return NextResponse.json({ added: 0, updated, alreadyComplete: true });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ message: "Add OPENAI_API_KEY to .env.local to translate the standard categories." }, { status: 503 });
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        instructions: "Translate each category name into Arabic (ar), French (fr), Hindi (hi), Spanish (es), Simplified Chinese (zh), and Portuguese (pt). Preserve the biological category meaning. Do not translate or alter the supplied English or Bengali names. Return only a JSON object with a categories array; each item must contain its supplied key and a names object with exactly ar, fr, hi, es, zh, and pt string values.",
        input: JSON.stringify(defaultCategories.map(({ key, en, bn }) => ({ key, en, bn }))),
        text: { format: { type: "json_object" } },
        max_output_tokens: 3000,
      }),
      signal: AbortSignal.timeout(45000),
    });
    const result = await response.json();
    if (!response.ok) {
      return NextResponse.json({ message: result.error?.message || "AI category translation failed." }, { status: 502 });
    }
    const outputText = result.output?.flatMap((item) => item.content || [])
      .find((part) => part.type === "output_text")?.text;
    const translated = JSON.parse(outputText || "{}");
    const byKey = new Map((translated.categories || []).map((item) => [item.key, item.names]));
    const incomplete = defaultCategories.find(({ key }) =>
      !targetLanguages.every((language) => typeof byKey.get(key)?.[language] === "string" && byKey.get(key)[language].trim()),
    );
    if (incomplete) throw new Error(`Translations are missing for ${incomplete.en}.`);

    let added = 0;
    let updated = 0;
    for (let index = 0; index < defaultCategories.length; index += 1) {
      const item = defaultCategories[index];
      const names = { en: item.en, bn: item.bn, ...byKey.get(item.key) };
      const category = existingCategories[index];
      if (!category) {
        await Category.create({ key: item.key, group: item.group, name: names, imageUrl: "" });
        added += 1;
        continue;
      }

      const existingNames = category.name?.toObject ? category.name.toObject() : category.name || {};
      category.key = item.key;
      category.group = item.group;
      category.name = Object.fromEntries(Object.entries(names).map(([language, value]) => [
        language,
        existingNames[language]?.trim() ? existingNames[language] : value,
      ]));
      await category.save();
      updated += 1;
    }
    return NextResponse.json({ added, updated });
  } catch (error) {
    return NextResponse.json({ message: error.message || "Could not add standard categories." }, { status: 500 });
  }
}
