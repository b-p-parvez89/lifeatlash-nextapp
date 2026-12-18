import { connectDB } from "@/lib/db";
import Species from "@/models/Species";
import SpeciesVisualEmbedding from "@/models/SpeciesVisualEmbedding";
import { embedImage } from "@/lib/image-embedding";
import { handleIdentify } from "@/lib/identify-handler";

export const runtime = "nodejs";

export async function POST(request) {
  return handleIdentify(request, {
    connectDB,
    Species,
    SpeciesVisualEmbedding,
    embedImage,
  });
}
