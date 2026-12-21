import { z } from "zod";

import { privateNoStoreJson, requireAuthenticatedRoute } from "@/lib/api/authenticated-route";
import type { JsonFieldValue } from "@/types/json";
import {
 dailyReadingCaptureResponseSchema,
 dailyReadingCaptureUrlRequestSchema,
 dailyReadingErrorResponseSchema,
 type DailyReadingErrorCode,
} from "@/features/daily-reading/model/daily-reading.schemas";
import { captureDailyReadingFromUrl } from "@/features/daily-reading/source/daily-reading-capture.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

function errorResponse(code: DailyReadingErrorCode, detail: string, status: number) {
 return privateNoStoreJson(
  dailyReadingErrorResponseSchema.parse({ code, detail: detail.slice(0, 1000) }),
  { status },
 );
}

export async function POST(request: Request) {
 const auth = await requireAuthenticatedRoute();
 if (!auth.authenticated) {
  return errorResponse("unauthorized", "Cần đăng nhập trước khi tải bài từ đường dẫn.", 401);
 }

 const body: JsonFieldValue = await request.json().catch(() => null);
 const parsed = dailyReadingCaptureUrlRequestSchema.safeParse(body);
 if (!parsed.success) {
  return errorResponse("invalid-request", "Đường dẫn bài báo không hợp lệ.", 400);
 }

 try {
  const capture = await captureDailyReadingFromUrl(parsed.data);
  if (capture.reading === null) {
   return errorResponse(
    "source-extraction-failed",
    capture.errorDetail || "Không trích xuất được bài tiếng Trung từ đường dẫn này.",
    422,
   );
  }
  return privateNoStoreJson(
   dailyReadingCaptureResponseSchema.parse({
    reading: capture.reading,
    report: {
     discoveryEndpoints: 1,
     discoveryResponses: 1,
     metadataCandidates: 1,
     policyCandidates: 1,
     attemptedExtractions: 1,
     selectedFinalScore: 100,
     usedFreshnessDays: null,
    },
   }),
  );
 } catch (error) {
  const detail =
   error instanceof z.ZodError
    ? "Bài nguồn không đúng contract Daily Reading."
    : error instanceof Error
      ? error.message
      : "Không thể tải bài từ đường dẫn này.";
  return errorResponse("source-extraction-failed", detail, 500);
 }
}
