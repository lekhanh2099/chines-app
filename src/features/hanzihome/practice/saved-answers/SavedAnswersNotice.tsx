"use client";

import { CloudOff } from "lucide-react";
import { useTranslations } from "next-intl";

import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";
import type { SavedAnswersStatus } from "./useSavedAnswers";

/** Says what is missing: earlier answers that could not be read, and answers only this device has. */
export function SavedAnswersNotice({
 status,
 waitingCount,
 className,
}: {
 status: SavedAnswersStatus;
 waitingCount: number;
 className?: string;
}) {
 const t = useTranslations("SavedAnswers");
 const isFailed = status === "failed";
 if (!isFailed && waitingCount === 0) return null;

 return (
  <div
   role="status"
   className={cn("flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1", className)}
  >
   {isFailed ? (
    <Typography variant="bodySmall" tone="secondary">
     {t("loadFailed")}
    </Typography>
   ) : null}
   {waitingCount > 0 ? (
    <Typography variant="bodySmall" tone="secondary" className="flex items-center gap-1.5">
     <CloudOff className="size-4 shrink-0" aria-hidden="true" />
     {t("waiting", { count: waitingCount })}
    </Typography>
   ) : null}
  </div>
 );
}
