import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { TtsStudioFromAddress } from "@/features/hanzihome/tts/TtsStudioFromAddress";
import { TtsStudioWorkspace } from "@/features/hanzihome/tts/TtsStudioWorkspace";
import { resolveRouteLocale } from "@/i18n/route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/tts">): Promise<Metadata> {
 const locale = await resolveRouteLocale(params);
 const t = await getTranslations({ locale, namespace: "Shell.navigation.items" });
 return { title: t("tts") };
}

export default function TtsStudioPage() {
 return (
  <div className="hanzihome-static-page min-w-0">
   <Suspense fallback={<TtsStudioWorkspace />}>
    <TtsStudioFromAddress />
   </Suspense>
  </div>
 );
}
