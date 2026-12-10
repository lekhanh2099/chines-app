import { describe, expect, it } from "vitest";

import { getLocaleFromPathname, localizePathname, stripLocaleFromPathname } from "./config";

describe("locale path helpers", () => {
 it("detects supported locale prefixes", () => {
  expect(getLocaleFromPathname("/vi/settings")).toBe("vi");
  expect(getLocaleFromPathname("/vi/reader?day=1")).toBe("vi");
  expect(getLocaleFromPathname("/vi")).toBe("vi");
  expect(getLocaleFromPathname("/en/settings")).toBeNull();
  expect(getLocaleFromPathname("/zh-CN")).toBeNull();
  expect(getLocaleFromPathname("/settings")).toBeNull();
 });

 it("strips only the leading supported locale and preserves suffixes", () => {
  expect(stripLocaleFromPathname("/vi/settings?section=app#reader")).toBe(
   "/settings?section=app#reader",
  );
  expect(stripLocaleFromPathname("/settings?section=app")).toBe("/settings?section=app");
 });

 it("localizes logical and already-localized paths idempotently", () => {
  expect(localizePathname("/settings?section=app", "vi")).toBe("/vi/settings?section=app");
  expect(localizePathname("/vi/settings?section=app", "vi")).toBe("/vi/settings?section=app");
  expect(localizePathname("/", "vi")).toBe("/vi");
 });
});
