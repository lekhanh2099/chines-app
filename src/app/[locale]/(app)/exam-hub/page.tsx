import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ExamHubPage } from "@/features/exam-hub/ExamHubPage";
import { getExamHubInitialPayload } from "@/features/exam-hub/model/exam-hub-data";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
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
