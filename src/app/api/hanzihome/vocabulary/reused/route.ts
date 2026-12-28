import { getReusedVocabularyWords } from "@/features/hanzihome/vocabulary-index/vocabulary-index.server";
import { apiError } from "@/lib/api/authenticated-route";
import { shippedContentJson } from "@/lib/api/shipped-content";

export function GET(request: Request) {
 try {
  return shippedContentJson(request, { words: getReusedVocabularyWords() });
 } catch {
  return apiError("Could not load reused vocabulary", 503, "VOCABULARY_UNAVAILABLE");
 }
}
