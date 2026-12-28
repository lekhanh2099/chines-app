import { getItWebVocabCorpus } from "@/features/hanzihome/static-json/it-web-vocab.server";
import { apiError } from "@/lib/api/authenticated-route";
import { shippedContentJson } from "@/lib/api/shipped-content";

export function GET(request: Request) {
 try {
  return shippedContentJson(request, getItWebVocabCorpus());
 } catch {
  return apiError("Could not load the IT vocabulary", 503, "VOCABULARY_UNAVAILABLE");
 }
}
