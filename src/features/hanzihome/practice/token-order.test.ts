import { describe, expect, it } from "vitest";

import { findTokenOrder } from "./token-order";

describe("findTokenOrder", () => {
 it("finds the pieces of a sentence in the order they stand in it", () => {
  expect(findTokenOrder(["下结论", "不要", "轻易"], "不要轻易下结论")).toEqual([1, 2, 0]);
  expect(findTokenOrder(["下结论", "不要", "轻易"], "不要 轻易")).toEqual([1, 2]);
 });

 it("uses every repeated piece once", () => {
  expect(findTokenOrder(["一", "天", "一"], "一天一")).toEqual([0, 1, 2]);
  expect(findTokenOrder(["一", "天"], "一天一")).toEqual([]);
 });

 it("tries another piece when the first match leads nowhere", () => {
  expect(findTokenOrder(["中", "中国", "人"], "中国人")).toEqual([1, 2]);
 });

 it("finds nothing for a sentence that the pieces no longer make, or for none", () => {
  expect(findTokenOrder(["你", "好"], "你们好")).toEqual([]);
  expect(findTokenOrder(["你", "好"], "")).toEqual([]);
  expect(findTokenOrder(["", "好"], "好")).toEqual([1]);
 });
});
