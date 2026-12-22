import { getPublishedStudioListeningLessonBundle } from "@/features/hanzihome/static-json/studio-published-content.server";
import { apiError } from "@/lib/api/authenticated-route";
import { shippedContentJson } from "@/lib/api/shipped-content";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
 params: Promise<{ lessonId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
 try {
  const { lessonId } = await context.params;
  const bundle = getPublishedStudioListeningLessonBundle(lessonId);
  if (!bundle) {
   return apiError("Listening lesson not found", 404, "LISTENING_LESSON_NOT_FOUND");
  }
  return shippedContentJson(request, { bundle });
 } catch {
  return apiError("Could not load listening lesson", 503, "LISTENING_UNAVAILABLE");
 }
}
