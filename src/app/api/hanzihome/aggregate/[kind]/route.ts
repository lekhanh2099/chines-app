import {
 AggregateKindSchema,
 type AggregateFilters,
} from "@/features/hanzihome/repositories/hanzihome-content-resources";
import { getCourseVocabularyItems } from "@/features/hanzihome/static-json/course-vocabulary.server";
import { getPublishedStudioAggregateItems } from "@/features/hanzihome/static-json/studio-published-content.server";
import { apiError } from "@/lib/api/authenticated-route";
import { shippedContentJson } from "@/lib/api/shipped-content";

type RouteContext = {
 params: Promise<{
  kind: string;
 }>;
};

export async function GET(request: Request, context: RouteContext) {
 try {
  const { kind: rawKind } = await context.params;
  const kind = AggregateKindSchema.safeParse(rawKind);

  if (!kind.success) {
   return apiError("Unsupported aggregate kind", 400, "UNSUPPORTED_AGGREGATE_KIND");
  }

  const url = new URL(request.url);
  const filters: AggregateFilters = {
   courseId: url.searchParams.get("courseId") ?? "",
   bookId: url.searchParams.get("bookId") ?? "",
   lessonId: url.searchParams.get("lessonId") ?? "",
   q: url.searchParams.get("q") ?? "",
  };
  // The converted course books have words; grammar points exist in the Studio course only.
  const courseItems = kind.data === "vocab" ? getCourseVocabularyItems(filters) : [];

  return shippedContentJson(request, {
   items: [...courseItems, ...getPublishedStudioAggregateItems({ kind: kind.data, filters })],
  });
 } catch {
  return apiError("Could not load aggregate content", 503, "AGGREGATE_UNAVAILABLE");
 }
}
