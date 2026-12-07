import { createStore } from "@tanstack/react-store";
import { z } from "zod";

const MAX_APP_NOTIFICATIONS = 30;

export const appNotificationStatusSchema = z.enum(["running", "success", "error"]);

/**
 * One status line about background work, such as "captions are ready".
 * Features post already translated text; the shell only lists it.
 */
export type AppNotification = {
 /** Stable per background job, so a later status replaces the earlier one. */
 id: string;
 status: z.infer<typeof appNotificationStatusSchema>;
 title: string;
 detail: string;
 createdAt: string;
 read: boolean;
 /** In-app page that shows the result or lets the learner fix the failure. */
 action?: { label: string; href: string };
};

export type AppNotificationInput = Omit<AppNotification, "createdAt" | "read"> & {
 /** True when the learner is already looking at the result. */
 seen: boolean;
};

type AppNotificationsState = {
 items: AppNotification[];
};

export const appNotificationsStore = createStore<
 AppNotificationsState,
 {
  post: (input: AppNotificationInput) => void;
  markAllRead: () => void;
  dismiss: (id: string) => void;
 }
>({ items: [] }, ({ setState }) => ({
 post: ({ seen, ...input }) =>
  setState((state) => ({
   items: [
    { ...input, createdAt: new Date().toISOString(), read: seen },
    ...state.items.filter((item) => item.id !== input.id),
   ].slice(0, MAX_APP_NOTIFICATIONS),
  })),

 markAllRead: () =>
  setState((state) =>
   state.items.some((item) => !item.read)
    ? { items: state.items.map((item) => (item.read ? item : { ...item, read: true })) }
    : state,
  ),

 dismiss: (id) =>
  setState((state) =>
   state.items.some((item) => item.id === id)
    ? { items: state.items.filter((item) => item.id !== id) }
    : state,
  ),
}));

/** Finished work that the learner has not looked at yet; running work is not counted. */
export function countUnreadAppNotifications(items: readonly AppNotification[]) {
 return items.filter(
  (item) => !item.read && item.status !== appNotificationStatusSchema.enum.running,
 ).length;
}
