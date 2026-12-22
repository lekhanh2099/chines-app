import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NotebookPage } from "@/features/notebook/NotebookPage";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: PageProps<"/[locale]/notebook">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("notebook") };
}

export default function Page() {
 return <NotebookPage />;
}
