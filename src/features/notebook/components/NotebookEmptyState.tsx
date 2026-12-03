import { SearchX } from "lucide-react";

import { EmptyState } from "@/components/patterns/empty-state";
import { useTranslations } from "next-intl";

export function NotebookEmptyState() {
 const t = useTranslations("Notebook");

 return (
  <EmptyState
   surface="card"
   size="spacious"
   className="min-h-72 content-center"
   icon={<SearchX />}
   title={t("empty.title")}
   description={t("empty.description")}
  />
 );
}
