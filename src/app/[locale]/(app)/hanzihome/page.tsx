import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { HanziHomeTextbookEntry } from "@/features/hanzihome/HanziHomeTextbookEntry";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: Pick<PageProps<"/[locale]/hanzihome">, "params">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("lessons") };
}

export default function HanziHomePage() {
 return <HanziHomeTextbookEntry />;
}
