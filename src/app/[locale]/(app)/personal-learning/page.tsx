import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PersonalLearningPage as PersonalLearningContent } from "@/features/personal-learning/PersonalLearningPage";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("personalLearning") };
}

export default async function PersonalLearningPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 const documentId = typeof params.document === "string" ? params.document : "";
 return (
  <div className="hanzihome-static-page min-w-0">
   <PersonalLearningContent documentId={documentId} />
  </div>
 );
}
