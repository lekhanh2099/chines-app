import { z } from "zod";

import {
 VOCABULARY_LOOKUP_SIZE,
 VOCABULARY_WORD_MAX_LENGTH,
} from "@/features/hanzihome/vocabulary-index/vocabulary-index";
import { getVocabularyEntries } from "@/features/hanzihome/vocabulary-index/vocabulary-index.server";
import { apiError } from "@/lib/api/authenticated-route";
import { shippedContentJson } from "@/lib/api/shipped-content";

const namesSchema = z.array(z.string().min(1).max(VOCABULARY_WORD_MAX_LENGTH));
const requestedWordsSchema = z
 .object({ ids: namesSchema, forms: namesSchema })
 .refine(({ ids, forms }) => ids.length + forms.length > 0)
 .refine(({ ids, forms }) => ids.length + forms.length <= VOCABULARY_LOOKUP_SIZE);

/**
 * Words of the store by id (`?id=…`) and by written form (`?hanzi=…`, every reading of it), each as
 * often as needed up to the lookup size.
 */
export function GET(request: Request) {
 const { searchParams } = new URL(request.url);
 const requested = requestedWordsSchema.safeParse({
  ids: searchParams.getAll("id"),
  forms: searchParams.getAll("hanzi"),
 });
 if (!requested.success) return apiError("Invalid words", 400, "INVALID_VOCABULARY_WORDS");

 try {
  return shippedContentJson(request, { entries: getVocabularyEntries(requested.data) });
 } catch {
  return apiError("Could not load vocabulary words", 503, "VOCABULARY_UNAVAILABLE");
 }
}
