import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HumanitiesPage as HumanitiesContent } from "@/features/humanities/HumanitiesPage";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("humanities") };
}

export default async function HumanitiesPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 return (
  <HumanitiesContent documentId={typeof params.document === "string" ? params.document : ""} />
 );
}
