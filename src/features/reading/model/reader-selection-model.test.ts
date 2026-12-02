import { describe, expect, it } from "vitest";

import { HIGHLIGHT_COLORS, removeById, upsertById } from "./reader-selection-model";

describe("reader selection model", () => {
 it("replaces an existing item in place", () => {
  const items = [
   { id: "a", value: 1 },
   { id: "b", value: 2 },
  ];
  const next = upsertById(items, { id: "a", value: 3 });
  expect(next).toEqual([
   { id: "a", value: 3 },
   { id: "b", value: 2 },
  ]);
  expect(next).not.toBe(items);
 });

 it("appends a new item", () => {
  expect(upsertById([{ id: "a" }], { id: "b" })).toEqual([{ id: "a" }, { id: "b" }]);
 });

 it("removes only the matching item", () => {
  expect(removeById([{ id: "a" }, { id: "b" }], "a")).toEqual([{ id: "b" }]);
  expect(removeById([{ id: "a" }], "missing")).toEqual([{ id: "a" }]);
 });

 it("keeps the four highlight colors in display order", () => {
  expect(HIGHLIGHT_COLORS.map(({ color }) => color)).toEqual(["yellow", "green", "blue", "pink"]);
 });
});
