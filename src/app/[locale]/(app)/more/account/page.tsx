import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MobileAccountPageView } from "@/components/layout/navigation/MobileAccountPageView";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({
 params,
}: PageProps<"/[locale]/more/account">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.morePage.account" });
 return { title: t("title") };
}

export default function MoreAccountPage() {
 return <MobileAccountPageView />;
}
