"use client";

import { useEffect } from "react";
import { toast, type ExternalToast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import {
 appNotificationStatusSchema,
 appNotificationsStore,
} from "@/stores/shell/app-notifications-store";

const SUCCESS_TOAST_MS = 5_000;

/**
 * Announces finished background work the learner is not looking at. A success fades on its
 * own; a failure stays until closed. Either way the bell keeps the notification.
 */
export function AppNotificationToasts() {
 const router = useRouter();

 useEffect(() => {
  const announced = new Set<string>();
  const subscription = appNotificationsStore.subscribe(({ items }) => {
   for (const item of items) {
    const announcementKey = `${item.id}:${item.createdAt}`;
    if (announced.has(announcementKey)) continue;
    announced.add(announcementKey);
    if (item.read || item.status === appNotificationStatusSchema.enum.running) continue;

    const action = item.action;
    const options: ExternalToast = {
     id: item.id,
     // The header corner holds the bell, which a toast that stays open would cover.
     position: "bottom-right",
     description: item.detail,
     action: action ? { label: action.label, onClick: () => router.push(action.href) } : undefined,
    };
    if (item.status === appNotificationStatusSchema.enum.error) {
     toast.error(item.title, { ...options, duration: Number.POSITIVE_INFINITY, closeButton: true });
    } else {
     toast.success(item.title, { ...options, duration: SUCCESS_TOAST_MS });
    }
   }
  });
  return () => subscription.unsubscribe();
 }, [router]);

 return null;
}
