import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReadingCollectionPage } from "@/features/reading/workspaces/ReadingCollectionPage";
export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("readerPractice") };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
 const paramsValue = await params;
 return <ReadingCollectionPage kind="reinforcement" slug={paramsValue.slug} />;
}
