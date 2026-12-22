import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { RadicalCharacterWorkspace } from "@/features/hanzihome/radical-characters/RadicalCharacterWorkspace";
import { getRadicalCharacterSets } from "@/features/hanzihome/radical-characters/radical-characters.server";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("inspector") };
}

export default async function RadicalCharacterPage({
 params,
}: Pick<PageProps<"/[locale]/radicals/characters/[hanzi]">, "params">) {
 const hanzi = decodeURIComponent((await params).hanzi);
 const [set] = getRadicalCharacterSets(hanzi);
 if (!set) notFound();

 return <RadicalCharacterWorkspace set={set} hanzi={hanzi} />;
}
