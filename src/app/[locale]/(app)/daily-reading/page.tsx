import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DailyReadingWorkspace } from "@/features/daily-reading/DailyReadingWorkspace";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { GeneratedDailyReadingArea } from "@/features/daily-reading/GeneratedDailyReadingArea";
import {
 getReaderDocument,
 listReaderDocuments,
} from "@/features/reading/repositories/reading-content.repository";
import { getStaticStudioLessonDetail } from "@/features/hanzihome/static-json/studio-static-content";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("dailyReading") };
}

export default async function DailyReadingPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 const documentId = typeof params.document === "string" ? params.document : "";

 if (documentId.length === 0) {
  return (
   <>
    {typeof params.generated === "string" ? null : (
     <SkillsHubHeaderContext sectionId="dailyReading" />
    )}
    <div className="hanzihome-static-page min-w-0">
     <GeneratedDailyReadingArea />
    </div>
   </>
  );
 }

 const initialDocuments = await listReaderDocuments("daily");
 const initialResource = await getReaderDocument(documentId);
 const initialLesson =
  initialResource === null ? null : getStaticStudioLessonDetail(initialResource.document.lesson_id);

 return (
  <div className="hanzihome-static-page min-w-0">
   <DailyReadingWorkspace
    initialDocuments={initialDocuments}
    initialResource={initialResource}
    initialLesson={initialLesson}
   />
  </div>
 );
}
