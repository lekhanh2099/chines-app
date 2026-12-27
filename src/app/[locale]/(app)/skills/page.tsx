import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
 getTextbookCatalog,
 isListeningSkillBookKey,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { SkillsHubHeaderContext } from "@/features/skills-hub/SkillsHubHeaderContext";
import { SkillsHubPage } from "@/features/skills-hub/SkillsHubPage";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: PageProps<"/[locale]/skills">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("skillsHub") };
}

export default function SkillsPage() {
 return (
  <>
   <SkillsHubHeaderContext />
   <SkillsHubPage
    listeningBook={getTextbookCatalog().find((book) => isListeningSkillBookKey(book.key))}
   />
  </>
 );
}
