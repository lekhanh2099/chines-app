import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { HanziHomeHtmlArtifactsPage } from "@/features/hanzihome/html-artifacts/HanziHomeHtmlArtifactsPage";
import { hasHanziHomeContentCapability } from "@/features/hanzihome/server/content-capability";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { requireAuthenticatedRoute } from "@/lib/api/authenticated-route";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("htmlArtifacts") };
}

export default async function HtmlArtifactsPage() {
 const auth = await requireAuthenticatedRoute();
 if (
  !auth.authenticated ||
  !(await hasHanziHomeContentCapability(auth.context.supabase, auth.context.user.id))
 ) {
  notFound();
 }

 return (
  <>
   <SkillsHubHeaderContext sectionId="htmlArtifacts" />
   <HanziHomeHtmlArtifactsPage />
  </>
 );
}
