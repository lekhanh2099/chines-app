import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HumanitiesTrackWorkspace } from "@/features/humanities/HumanitiesTrackWorkspace";
import {
 getReaderDocument,
 listReaderDocuments,
} from "@/features/reading/repositories/reading-content.repository";

/** Every learner gets the same content, so reopening the page within 30 minutes reuses it. */
export const unstable_dynamicStaleTime = 1800;

export async function generateMetadata(): Promise<Metadata> {
 const t = await getTranslations("Humanities.track.titles");
 return { title: t("history") };
}

export default async function HumanitiesHistoryPage({
 searchParams,
}: {
 searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
 const params = await searchParams;
 const documentId = typeof params.document === "string" ? params.document : "";
 const initialDocuments = await listReaderDocuments("humanities");
 const initialResource = documentId.length > 0 ? await getReaderDocument(documentId) : null;

 return (
  <div className="hanzihome-static-page min-w-0">
   <HumanitiesTrackWorkspace
    kind="history"
    initialDocuments={initialDocuments}
    initialResource={initialResource}
   />
  </div>
 );
}
