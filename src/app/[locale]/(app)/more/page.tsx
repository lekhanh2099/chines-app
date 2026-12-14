import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MobileMorePageView } from "@/components/layout/navigation/MobileMorePageView";
import { hasHanziHomeContentCapability } from "@/features/hanzihome/server/content-capability";
import { requireAuthenticatedRoute } from "@/lib/api/authenticated-route";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.morePage");
 return { title: t("title") };
}

export default async function MorePage() {
 const auth = await requireAuthenticatedRoute();
 const canManageContent =
  auth.authenticated &&
  (await hasHanziHomeContentCapability(auth.context.supabase, auth.context.user.id));

 return <MobileMorePageView canManageContent={canManageContent} />;
}
