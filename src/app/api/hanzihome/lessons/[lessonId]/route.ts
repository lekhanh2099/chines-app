import { getPublishedStudioLessonDetail } from "@/features/hanzihome/static-json/studio-published-content.server";
import { apiError } from "@/lib/api/authenticated-route";
import { shippedContentJson } from "@/lib/api/shipped-content";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
 params: Promise<{
  lessonId: string;
 }>;
};

export async function GET(request: Request, context: RouteContext) {
 try {
  const { lessonId } = await context.params;
  const lesson = getPublishedStudioLessonDetail(lessonId);
  if (!lesson) return apiError("Lesson not found", 404, "LESSON_NOT_FOUND");
  return shippedContentJson(request, { lesson });
 } catch {
  return apiError("Could not load lesson", 503, "LESSON_UNAVAILABLE");
 }
}
