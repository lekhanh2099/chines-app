import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { ReaderDataQualityWorkspace } from "@/features/reading/workspaces/ReaderDataQualityWorkspace";
import { hasHanziHomeContentCapability } from "@/features/hanzihome/server/content-capability";
import { requireAuthenticatedRoute } from "@/lib/api/authenticated-route";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("dataQuality") };
}

export default async function DataQualityPage() {
 const auth = await requireAuthenticatedRoute();
 if (
  !auth.authenticated ||
  !(await hasHanziHomeContentCapability(auth.context.supabase, auth.context.user.id))
 ) {
  notFound();
 }

 return (
  <div className="hanzihome-static-page min-w-0">
   <ReaderDataQualityWorkspace />
  </div>
 );
}
