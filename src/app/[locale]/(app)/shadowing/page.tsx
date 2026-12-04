import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { YoutubeShadowingWorkspace } from "@/features/youtube-shadowing/YoutubeShadowingWorkspace";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("shadowing") };
}

export default function ShadowingPage() {
 return (
  <>
   <SkillsHubHeaderContext sectionId="shadowing" />
   <Suspense fallback={null}>
    <YoutubeShadowingWorkspace />
   </Suspense>
  </>
 );
}
