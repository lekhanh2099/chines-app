import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RadicalsPageView } from "@/features/hanzihome/RadicalsPageView";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: PageProps<"/[locale]/radicals">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("radicals") };
}

export default function RadicalsPage() {
 return <RadicalsPageView />;
}
