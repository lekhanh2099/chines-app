import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MobileAccountPageView } from "@/components/layout/navigation/MobileAccountPageView";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.morePage.account");
 return { title: t("title") };
}

export default function MoreAccountPage() {
 return <MobileAccountPageView />;
}
