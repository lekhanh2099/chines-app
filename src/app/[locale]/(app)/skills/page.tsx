import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { hasHanziHomeContentCapability } from "@/features/hanzihome/server/content-capability";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { SkillsHubPage } from "@/features/skills-hub/SkillsHubPage";
import { requireAuthenticatedRoute } from "@/lib/api/authenticated-route";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("skillsHub") };
}

export default async function SkillsPage() {
 const auth = await requireAuthenticatedRoute();
 const canManageContent =
  auth.authenticated &&
  (await hasHanziHomeContentCapability(auth.context.supabase, auth.context.user.id));

 return (
  <>
   <SkillsHubHeaderContext />
   <SkillsHubPage canManageContent={canManageContent} />
  </>
 );
}
