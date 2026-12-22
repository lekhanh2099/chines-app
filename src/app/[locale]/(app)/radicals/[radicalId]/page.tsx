import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RadicalDetailWorkspace } from "@/features/hanzihome/radical-characters/RadicalDetailWorkspace";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("radicals") };
}

export default async function RadicalDetailPage({
 params,
}: Pick<PageProps<"/[locale]/radicals/[radicalId]">, "params">) {
 const { radicalId } = await params;
 return <RadicalDetailWorkspace radicalId={decodeURIComponent(radicalId)} />;
}
