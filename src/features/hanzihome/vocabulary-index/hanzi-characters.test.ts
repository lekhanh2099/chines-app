import { describe, expect, it } from "vitest";

import { getUniqueChineseCharacters } from "./hanzi-characters";

describe("getUniqueChineseCharacters", () => {
 it("preserves first-seen order and strips non-Hanzi characters", () => {
  expect(getUniqueChineseCharacters("A你好，你好。中國 / 中")).toEqual(["你", "好", "中", "國"]);
  expect(getUniqueChineseCharacters("abc 123")).toEqual([]);
 });
});
