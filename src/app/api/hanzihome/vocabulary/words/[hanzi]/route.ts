import { getVocabularyWord } from "@/features/hanzihome/vocabulary-index/vocabulary-index.server";
import { apiError } from "@/lib/api/authenticated-route";
import { shippedContentJson } from "@/lib/api/shipped-content";

type RouteContext = {
 params: Promise<{
  hanzi: string;
 }>;
};

export async function GET(request: Request, context: RouteContext) {
 const hanzi = (await context.params).hanzi.trim().slice(0, 64);
 if (!hanzi) return apiError("Missing word", 400, "INVALID_VOCABULARY_WORD");

 try {
  return shippedContentJson(request, getVocabularyWord(hanzi));
 } catch {
  return apiError("Could not load vocabulary word", 503, "VOCABULARY_UNAVAILABLE");
 }
}
