import "server-only";

import { listReaderDocuments } from "@/features/reading/repositories/reading-content.repository";
import { createServiceRoleSupabaseClient } from "@/lib/supabase/service-role.server";

type HomeLearningOverview = {
 readerCompletedCount: number;
 readerDocumentCount: number;
};

export async function getHomeLearningOverview(userId: string): Promise<HomeLearningOverview> {
 const authority = createServiceRoleSupabaseClient();
 const [readerCompletedResult, readerDocuments] = await Promise.all([
  authority
   .from("hanzihome_reader_progress")
   .select("document_id", { count: "exact", head: true })
   .eq("user_id", userId)
   .eq("completed", true),
  listReaderDocuments(),
 ]);

 if (readerCompletedResult.error) throw new Error(readerCompletedResult.error.message);

 return {
  readerCompletedCount: readerCompletedResult.count ?? 0,
  readerDocumentCount: readerDocuments.length,
 };
}
