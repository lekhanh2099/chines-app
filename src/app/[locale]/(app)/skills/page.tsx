import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { SkillsHubPage } from "@/features/skills-hub/SkillsHubPage";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("skillsHub") };
}

export default function SkillsPage() {
 return (
  <>
   <SkillsHubHeaderContext />
   <SkillsHubPage />
  </>
 );
}
