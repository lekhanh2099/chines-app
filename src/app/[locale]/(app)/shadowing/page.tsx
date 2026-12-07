import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { YoutubeShadowingWorkspace } from "@/features/youtube-shadowing/YoutubeShadowingWorkspace";
import { youtubeVideoIdSchema } from "@/features/youtube-shadowing/model/youtube-transcript.schemas";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("shadowing") };
}

export default async function ShadowingPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const { v } = await searchParams;
 // An open video puts its own title and practice modes in the header.
 const hasVideo = youtubeVideoIdSchema.safeParse(v).success;
 return (
  <>
   {hasVideo ? null : <SkillsHubHeaderContext sectionId="shadowing" />}
   <Suspense fallback={null}>
    <YoutubeShadowingWorkspace />
   </Suspense>
  </>
 );
}
