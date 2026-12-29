import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SpeakingDrillsWorkspace } from "@/features/hanzihome/speaking-drills/SpeakingDrillsWorkspace";
import {
 getSpeakingDrillSelection,
 getSpeakingDrillsCatalog,
} from "@/features/hanzihome/speaking-drills/speaking-drills-content.server";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("speakingDrills") };
}

export default async function SpeakingDrillsPage({
 searchParams,
}: Pick<PageProps<"/[locale]/speaking-drills">, "searchParams">) {
 const params = await searchParams;
 const topicId = typeof params.topic === "string" ? params.topic : "";

 return (
  <div className="hanzihome-static-page hanzihome-workspace-page min-w-0">
   <SpeakingDrillsWorkspace
    catalog={getSpeakingDrillsCatalog()}
    selection={getSpeakingDrillSelection(topicId)}
   />
  </div>
 );
}
