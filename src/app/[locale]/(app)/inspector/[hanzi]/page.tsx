import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { VocabularyWordWorkspace } from "@/features/hanzihome/vocabulary-index/VocabularyWordWorkspace";
import { getVocabularyWord } from "@/features/hanzihome/vocabulary-index/vocabulary-index.server";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("inspector") };
}

export default async function VocabularyWordPage({
 params,
}: Pick<PageProps<"/[locale]/inspector/[hanzi]">, "params">) {
 const hanzi = decodeURIComponent((await params).hanzi).trim();
 return <VocabularyWordWorkspace hanzi={hanzi} word={getVocabularyWord(hanzi)} />;
}
