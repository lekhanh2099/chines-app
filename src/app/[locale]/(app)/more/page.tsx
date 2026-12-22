import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { HanziHomeMorePage } from "@/features/hanzihome/components/layout/ContentCapabilityViews";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/more">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.morePage" });
 return { title: t("title") };
}

export default function MorePage() {
 return <HanziHomeMorePage />;
}
