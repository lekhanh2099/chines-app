import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PassiveListeningWorkspace } from "@/features/passive-listening/PassiveListeningWorkspace";
import { getListeningBooks } from "@/features/passive-listening/server/listening-catalog.server";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: PageProps<"/[locale]/skills/nghe-thu-dong">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("passiveListening") };
}

export default async function PassiveListeningPage({
 params,
}: PageProps<"/[locale]/skills/nghe-thu-dong">) {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "PassiveListening.list" });
 return (
  <>
   <SkillsHubHeaderContext sectionId="passiveListening" />
   <PassiveListeningWorkspace books={getListeningBooks((book) => t("vocabTitle", { book }))} />
  </>
 );
}
