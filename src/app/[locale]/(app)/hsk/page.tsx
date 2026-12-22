import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HskPage } from "@/features/hsk/HskPage";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("hskReading") };
}

export default async function Page({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const paramsValue = await searchParams;
 return (
  <HskPage documentId={typeof paramsValue.document === "string" ? paramsValue.document : ""} />
 );
}
