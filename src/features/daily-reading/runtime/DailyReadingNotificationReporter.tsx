"use client";

import { useEffect, useEffectEvent } from "react";
import { useTranslations } from "next-intl";

import {
 getDailyReadingSnapshot,
 subscribeDailyReading,
} from "@/features/daily-reading/local/daily-reading-storage.client";
import {
 dailyReadingNoticeKindSchema,
 diffDailyReadingNotices,
 type DailyReadingNotice,
} from "@/features/daily-reading/model/daily-reading-notices";
import {
 appNotificationStatusSchema,
 appNotificationsStore,
} from "@/stores/shell/app-notifications-store";

const kind = dailyReadingNoticeKindSchema.enum;
const status = appNotificationStatusSchema.enum;
const LIBRARY_HREF = "/daily-reading";

/** Reports found articles and finished translations in the notification bell. */
export function DailyReadingNotificationReporter() {
 const t = useTranslations("DailyReading.notifications");

 const report = useEffectEvent((notice: DailyReadingNotice) => {
  const { post, dismiss } = appNotificationsStore.actions;
  const captureId = `daily-reading-capture:${notice.captureRunId}`;
  const articleId = `daily-reading:${notice.articleId}`;
  const seen = window.location.pathname.endsWith(LIBRARY_HREF);
  const read = {
   label: t("read"),
   href: `${LIBRARY_HREF}?generated=${encodeURIComponent(notice.articleId)}`,
  };

  switch (notice.kind) {
   case kind.capturing:
    post({
     id: captureId,
     status: status.running,
     title: t("capturingTitle"),
     detail: t("runningDetail"),
     seen: true,
    });
    return;
   case kind.captureFailed:
    post({
     id: captureId,
     status: status.error,
     title: t("captureFailedTitle"),
     detail: t("captureFailedDetail"),
     action: { label: t("retry"), href: LIBRARY_HREF },
     seen,
    });
    return;
   case kind.found:
    dismiss(captureId);
    post({
     id: articleId,
     status: status.success,
     title: t("foundTitle"),
     detail: notice.titleZh,
     action: read,
     seen,
    });
    return;
   case kind.translating:
    post({
     id: articleId,
     status: status.running,
     title: t("translatingTitle"),
     detail: notice.titleZh,
     action: read,
     seen: true,
    });
    return;
   case kind.translated:
    post({
     id: articleId,
     status: status.success,
     title: t("translatedTitle"),
     detail: notice.titleZh,
     action: read,
     seen,
    });
    return;
   case kind.translationFailed:
    post({
     id: articleId,
     status: status.error,
     title: t("translationFailedTitle"),
     detail: notice.titleZh,
     action: read,
     seen,
    });
  }
 });

 useEffect(() => {
  let previous = getDailyReadingSnapshot();
  return subscribeDailyReading(() => {
   const next = getDailyReadingSnapshot();
   for (const notice of diffDailyReadingNotices(previous, next)) report(notice);
   previous = next;
  });
 }, []);

 return null;
}
