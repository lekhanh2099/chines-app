import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PersonalLearningPage as PersonalLearningContent } from "@/features/personal-learning/PersonalLearningPage";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("personalLearning") };
}

export default async function PersonalLearningDocumentPage({
 params,
}: {
 params: Promise<{ slug: string }>;
}) {
 const { slug } = await params;
 return (
  <div className="hanzihome-static-page min-w-0">
   <PersonalLearningContent slug={slug} />
  </div>
 );
}
