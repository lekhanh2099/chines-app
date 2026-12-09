import { describe, expect, it } from "vitest";

import {
 findActiveSegmentIndex,
 mergeIntoSentences,
 estimateWordTimings,
 isCoarseScript,
 normalizeGeminiTranscriptSegments,
 normalizeTimedTextSegments,
} from "./transcript-segments";

describe("normalizeTimedTextSegments", () => {
 it("joins segs, replaces newlines, trims, drops empty events, and sorts by startMs", () => {
  const result = normalizeTimedTextSegments(
   [
    { tStartMs: 8000, dDurationMs: 2500, segs: [{ utf8: "然后回家\n做饭" }] },
    { tStartMs: 2000, dDurationMs: 2000, segs: [{ utf8: "   " }] },
    { tStartMs: 3000, dDurationMs: 2500, segs: [{ utf8: "早上好，" }, { utf8: "我是佳佳" }] },
   ],
   30,
  );

  expect(result).toEqual([
   { startMs: 3000, endMs: 5500, text: "早上好，我是佳佳" },
   { startMs: 8000, endMs: 10500, text: "然后回家 做饭" },
  ]);
 });

 it("derives endMs from next startMs or lengthSeconds when duration is missing", () => {
  const result = normalizeTimedTextSegments(
   [
    { tStartMs: 1000, dDurationMs: 0, segs: [{ utf8: "今天天气很好。" }] },
    { tStartMs: 4500, dDurationMs: 0, segs: [{ utf8: "我们一起去公园" }] },
   ],
   10,
  );

  expect(result).toEqual([
   { startMs: 1000, endMs: 4500, text: "今天天气很好。" },
   { startMs: 4500, endMs: 10000, text: "我们一起去公园" },
  ]);
 });

 it("keeps YouTube word offsets through cue merges without timing the added punctuation", () => {
  const [result] = normalizeTimedTextSegments(
   [
    {
     tStartMs: 1000,
     dDurationMs: 500,
     segs: [{ utf8: "  今天" }, { utf8: " 好", tOffsetMs: 300 }],
    },
    {
     tStartMs: 1700,
     dDurationMs: 700,
     segs: [{ utf8: "我们" }, { utf8: "练吧", tOffsetMs: 200 }, { utf8: "。\n" }],
    },
   ],
   30,
  );

  expect(result?.text).toBe("今天 好，我们练吧。");
  expect(
   result?.wordTimings?.map((word) => [
    result.text.slice(word.startIndex, word.endIndex),
    word.startMs,
    word.endMs,
   ]),
  ).toEqual([
   ["今天", 1000, 1300],
   ["好", 1300, 1500],
   ["我们", 1700, 1900],
   ["练吧", 1900, 2400],
  ]);
 });

 it.each([undefined, 0, -100, 1500])(
  "keeps the whole sentence when the second word offset is %s",
  (tOffsetMs) => {
   expect(
    normalizeTimedTextSegments(
     [{ tStartMs: 1000, dDurationMs: 1500, segs: [{ utf8: "欢迎" }, { utf8: "回来", tOffsetMs }] }],
     10,
    ),
   ).toEqual([{ startMs: 1000, endMs: 2500, text: "欢迎回来" }]);
  },
 );
});

describe("mergeIntoSentences", () => {
 it("joins subtitle lines into one sentence until a pause", () => {
  // Real YouTube caption lines from a speech, two seconds each.
  const result = mergeIntoSentences([
   { startMs: 42278, endMs: 44278, text: "村上春树说" },
   { startMs: 44278, endMs: 46278, text: "普通人啊 生在普通家庭" },
   { startMs: 47342, endMs: 49342, text: "长在普通家庭" },
   { startMs: 49342, endMs: 51342, text: "一张普通的脸" },
   { startMs: 51342, endMs: 53342, text: "普通的成绩" },
  ]);

  expect(result).toEqual([
   { startMs: 42278, endMs: 46278, text: "村上春树说，普通人啊 生在普通家庭" },
   { startMs: 47342, endMs: 53342, text: "长在普通家庭，一张普通的脸，普通的成绩" },
  ]);
 });

 it("does not add a comma after a line that already ends with one", () => {
  const result = mergeIntoSentences([
   { startMs: 0, endMs: 1500, text: "到了傍晚，" },
   { startMs: 1500, endMs: 3500, text: "就搬着小凳子在自家门口" },
  ]);

  expect(result).toEqual([{ startMs: 0, endMs: 3500, text: "到了傍晚，就搬着小凳子在自家门口" }]);
 });

 it("ends the sentence at a full stop, question or exclamation mark", () => {
  const result = mergeIntoSentences([
   { startMs: 0, endMs: 500, text: "好！" },
   { startMs: 500, endMs: 2500, text: "我们现在开始练习" },
  ]);

  expect(result.map((segment) => segment.text)).toEqual(["好！", "我们现在开始练习"]);
 });

 it("does not join across a pause longer than 400ms", () => {
  const result = mergeIntoSentences([
   { startMs: 0, endMs: 300, text: "嗨" },
   { startMs: 800, endMs: 2800, text: "今天我们一起学习" },
  ]);

  expect(result).toHaveLength(2);
 });

 it("stops at about one breath of speech", () => {
  const lines = [
   "我像大多数农村的孩子一样",
   "白天和小伙伴一起奔跑",
   "一起爬树",
   "一起在麦地里打滚",
  ];
  const result = mergeIntoSentences(
   lines.map((text, index) => ({ startMs: index * 2000, endMs: (index + 1) * 2000, text })),
  );

  expect(result.map((segment) => segment.text)).toEqual([
   "我像大多数农村的孩子一样，白天和小伙伴一起奔跑，一起爬树",
   "一起在麦地里打滚",
  ]);
 });

 it("does not join lines that together run longer than ten seconds", () => {
  const result = mergeIntoSentences([
   { startMs: 0, endMs: 6000, text: "我们" },
   { startMs: 6000, endMs: 12000, text: "慢慢来" },
  ]);

  expect(result).toHaveLength(2);
 });
});

describe("findActiveSegmentIndex", () => {
 const segments = [
  { startMs: 1000, endMs: 3000, text: "第一句" },
  { startMs: 4000, endMs: 6000, text: "第二句" },
  { startMs: 6000, endMs: 9000, text: "第三句" },
 ];

 it("returns -1 for empty list or before the first segment", () => {
  expect(findActiveSegmentIndex([], 1500)).toBe(-1);
  expect(findActiveSegmentIndex(segments, 0)).toBe(-1);
  expect(findActiveSegmentIndex(segments, 999)).toBe(-1);
 });

 it("finds the latest segment started at or before currentMs", () => {
  expect(findActiveSegmentIndex(segments, 1000)).toBe(0);
  expect(findActiveSegmentIndex(segments, 3500)).toBe(0);
  expect(findActiveSegmentIndex(segments, 4000)).toBe(1);
  expect(findActiveSegmentIndex(segments, 6000)).toBe(2);
  expect(findActiveSegmentIndex(segments, 12000)).toBe(2);
 });
});

describe("normalizeGeminiTranscriptSegments", () => {
 it("sorts segments, repairs slight timestamp overlaps, and clamps to maxEndMs", () => {
  const result = normalizeGeminiTranscriptSegments(
   [
    { startMs: 3000, endMs: 5500, text: "第二句。" },
    { startMs: 1000, endMs: 3200, text: "第一句。\n" },
    { startMs: 5400, endMs: 12000, text: "第三句" },
    { startMs: 6000, endMs: 6000, text: "无效" },
    { startMs: 7000, endMs: 8000, text: "   " },
   ],
   10000,
  );

  expect(result).toEqual([
   { startMs: 1000, endMs: 3000, text: "第一句。" },
   { startMs: 3000, endMs: 5400, text: "第二句。" },
   { startMs: 5400, endMs: 10000, text: "第三句" },
  ]);
 });
});

describe("sentence-sized Gemini cues", () => {
 it("cuts a paragraph-long cue at sentence ends and shares its time by spoken characters", () => {
  const result = normalizeGeminiTranscriptSegments(
   [
    {
     startMs: 0,
     endMs: 12_000,
     text: "专家认为，人工智能不会取代老师。课堂上，讨论和思考变得更加重要。",
    },
   ],
   60_000,
  );

  expect(result).toEqual([
   { startMs: 0, endMs: 6000, text: "专家认为，人工智能不会取代老师。" },
   { startMs: 6000, endMs: 12_000, text: "课堂上，讨论和思考变得更加重要。" },
  ]);
 });

 it("cuts unpunctuated text evenly so no cue stays paragraph-long", () => {
  const text = "这是一段没有任何标点的很长的话".repeat(8);
  const result = normalizeGeminiTranscriptSegments([{ startMs: 0, endMs: 70_000, text }], 90_000);

  expect(result.length).toBeGreaterThanOrEqual(7);
  expect(result.map((segment) => segment.text).join("")).toBe(text);
  expect(result.at(-1)?.endMs).toBe(70_000);
  expect(isCoarseScript(result)).toBe(false);
  result.forEach((segment, index) => {
   expect(segment.startMs).toBe(result[index - 1]?.endMs ?? 0);
  });
 });

 it("leaves a sentence of ordinary length alone", () => {
  const segment = { startMs: 1000, endMs: 5200, text: "专家认为，人工智能不会取代老师。" };
  expect(normalizeGeminiTranscriptSegments([segment], 60_000)).toEqual([segment]);
 });

 it("flags scripts saved with paragraph-long cues", () => {
  expect(isCoarseScript([{ startMs: 0, endMs: 70_300, text: "很长的一段" }])).toBe(true);
  expect(isCoarseScript([{ startMs: 0, endMs: 9000, text: "一句话" }])).toBe(false);
 });
});

describe("estimateWordTimings", () => {
 it("spreads the cue over its words and skips punctuation", () => {
  const segment = { startMs: 1000, endMs: 5000, text: "专家认为，人工智能。" };
  const timings = estimateWordTimings(segment);

  expect(timings.at(0)?.startMs).toBe(1000);
  expect(timings.at(-1)?.endMs).toBe(5000);
  expect(timings.map((word) => segment.text.slice(word.startIndex, word.endIndex)).join("")).toBe(
   "专家认为人工智能",
  );
  timings.forEach((word, index) => {
   expect(word.startMs).toBe(timings[index - 1]?.endMs ?? 1000);
  });
 });

 it("returns nothing for a cue without a duration", () => {
  expect(estimateWordTimings({ startMs: 0, endMs: 0, text: "你好" })).toEqual([]);
 });
});
