import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ExamHubPage } from "@/features/exam-hub/ExamHubPage";
import { getExamHubInitialPayload } from "@/features/exam-hub/model/exam-hub-data";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: PageProps<"/[locale]/exam-hub">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("examHub") };
}

export default function ExamHubRoutePage() {
 const initialPayload = getExamHubInitialPayload();

 return (
  <>
   <SkillsHubHeaderContext sectionId="examHub" />
   <ExamHubPage initialPayload={initialPayload} />
  </>
 );
}
