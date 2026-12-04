import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ReadingCollectionPage } from "@/features/reading/workspaces/ReadingCollectionPage";
export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("readerCourse") };
}

export default async function Page({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const paramsValue = await searchParams;
 return (
  <ReadingCollectionPage
   kind="core"
   documentId={typeof paramsValue.document === "string" ? paramsValue.document : ""}
  />
 );
}
