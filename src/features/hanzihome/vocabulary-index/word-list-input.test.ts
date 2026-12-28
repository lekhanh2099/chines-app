import { describe, expect, it } from "vitest";

import { parseWordList } from "./word-list-input";

describe("parseWordList", () => {
 it("reads table rows, tabbed cells and lines with dashes or colons", () => {
  const words = parseWordList(
   [
    "| 中文 | Pinyin | Nghĩa |",
    "|---|:---:|---|",
    "| 排期 | páiqī | Lên lịch làm | 这个需求什么时候能排期？ | Khi nào xếp lịch được? |",
    "联调\tliántiáo\tTest tích hợp FE-BE\t下午我们联调一下接口。",
    "上线 - shàngxiàn - Go-live / đưa lên bản thật",
    "需求: yêu cầu",
    "注册 (zhùcè) - đăng ký",
    "回滚-quay lại bản cũ",
   ].join("\r\n"),
  );

  expect(words).toEqual([
   {
    hanzi: "排期",
    pinyin: "páiqī",
    meaning: "Lên lịch làm",
    exampleZh: "这个需求什么时候能排期？",
    exampleVi: "Khi nào xếp lịch được?",
    note: "Khi nào xếp lịch được?",
   },
   {
    hanzi: "联调",
    pinyin: "liántiáo",
    meaning: "Test tích hợp FE-BE",
    exampleZh: "下午我们联调一下接口。",
   },
   { hanzi: "上线", pinyin: "shàngxiàn", meaning: "Go-live / đưa lên bản thật" },
   { hanzi: "需求", pinyin: "", meaning: "yêu cầu" },
   { hanzi: "注册", pinyin: "zhùcè", meaning: "đăng ký" },
   { hanzi: "回滚", pinyin: "", meaning: "quay lại bản cũ" },
  ]);
 });

 it("keeps an empty pinyin cell in its column and a fourth column without Hanzi as a note", () => {
  expect(parseWordList("需求\t\tyêu cầu\t我有需求。")).toEqual([
   { hanzi: "需求", pinyin: "", meaning: "yêu cầu", exampleZh: "我有需求。" },
  ]);
  expect(parseWordList("需求 | xūqiú | yêu cầu | hay gặp ở công ty")).toEqual([
   { hanzi: "需求", pinyin: "xūqiú", meaning: "yêu cầu", note: "hay gặp ở công ty" },
  ]);
 });

 it("leaves out lines without a word or a meaning", () => {
  expect(parseWordList("\n   \nyêu cầu - 需求\n需求\n需求 | xūqiú |  | 我有需求。")).toEqual([]);
 });
});
