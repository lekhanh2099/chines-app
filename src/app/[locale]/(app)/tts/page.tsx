import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TtsStudioWorkspace } from "@/features/hanzihome/tts/TtsStudioWorkspace";

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Shell.navigation.items");
 return { title: t("tts") };
}

export default function TtsStudioPage() {
 return (
  <div className="hanzihome-static-page min-w-0">
   <TtsStudioWorkspace />
  </div>
 );
}
