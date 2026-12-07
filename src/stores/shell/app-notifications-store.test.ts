import { beforeEach, describe, expect, it } from "vitest";

import {
 appNotificationStatusSchema,
 appNotificationsStore,
 countUnreadAppNotifications,
 type AppNotificationInput,
} from "./app-notifications-store";

const status = appNotificationStatusSchema.enum;

function input(overrides: Partial<AppNotificationInput>): AppNotificationInput {
 return {
  id: "job-1",
  status: status.success,
  title: "Ready",
  detail: "",
  seen: false,
  ...overrides,
 };
}

describe("appNotificationsStore", () => {
 beforeEach(() => {
  appNotificationsStore.setState(() => ({ items: [] }));
 });

 it("replaces the earlier status of the same job and moves it to the top", () => {
  const { post } = appNotificationsStore.actions;
  post(input({ id: "job-1", status: status.running, title: "Working" }));
  post(input({ id: "job-2", title: "Other" }));
  post(input({ id: "job-1", status: status.success, title: "Done" }));

  expect(appNotificationsStore.state.items.map((item) => [item.id, item.title])).toEqual([
   ["job-1", "Done"],
   ["job-2", "Other"],
  ]);
 });

 it("counts finished unread work only", () => {
  const { post, markAllRead } = appNotificationsStore.actions;
  post(input({ id: "running", status: status.running }));
  post(input({ id: "seen", seen: true }));
  post(input({ id: "failed", status: status.error }));
  post(input({ id: "ready" }));

  expect(countUnreadAppNotifications(appNotificationsStore.state.items)).toBe(2);
  markAllRead();
  expect(countUnreadAppNotifications(appNotificationsStore.state.items)).toBe(0);
 });

 it("keeps the newest thirty and drops a dismissed one", () => {
  const { post, dismiss } = appNotificationsStore.actions;
  for (let index = 0; index < 35; index += 1) post(input({ id: `job-${index}` }));
  expect(appNotificationsStore.state.items).toHaveLength(30);
  expect(appNotificationsStore.state.items[0]?.id).toBe("job-34");

  dismiss("job-34");
  expect(appNotificationsStore.state.items[0]?.id).toBe("job-33");
 });
});
