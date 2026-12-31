import { describe, expect, it } from "vitest";

import { dailyReadingSchema } from "@/features/daily-reading/model/daily-reading.schemas";
import {
 buildDailyReadingAgentPrompt,
 buildDailyReadingShortcutPrompt,
 buildManualDailyReadingArticle,
 exportDailyReadingManualEnrichmentJson,
 isManualLocalDailyReadingUrl,
 parseDailyReadingManualEnrichmentImport,
} from "@/features/daily-reading/model/daily-reading-agent-prompt";
import { defaultDailyReadingSettings } from "@/features/daily-reading/model/daily-reading.settings";

describe("Daily Reading manual agent prompt & JSON import", () => {
 const article = buildManualDailyReadingArticle({
  titleZh: "中越经贸合作迎来新机遇",
  bodyZh: "近年来，中越两国经贸合作持续深化。\n\n双方在数字经济与绿色能源领域开展广泛交流。",
  publisher: "Báo mẫu",
  topic: "society",
  targetLevel: "HSK5",
  now: new Date("2026-12-21T08:00:00.000Z"),
 });

 it("builds a valid DailyReading from pasted Chinese paragraphs", () => {
  expect(article.article.paragraphs).toHaveLength(2);
  expect(article.article.paragraphs[0]?.id).toBe("source-p1");
  expect(article.article.paragraphs[1]?.id).toBe("source-p2");
  expect(article.releaseKind).toBe("manual");
  expect(article.enrichment.translation.status).toBe("idle");
  expect(article.enrichment.vocabulary.status).toBe("idle");
  expect(isManualLocalDailyReadingUrl(article.source.url)).toBe(true);
 });

 it("renders the configured prompt with real paragraph IDs, article text, and JSON schema", () => {
  const prompt = buildDailyReadingAgentPrompt(article, defaultDailyReadingSettings);

  expect(prompt).toContain("HSK5");
  expect(prompt).toContain("source-p1, source-p2");
  expect(prompt).toContain("[source-p1] 近年来，中越两国经贸合作持续深化。");
  expect(prompt).toContain('"paragraphId": "source-p1"');
  expect(prompt).toContain('"hanzi": "关键词"');
 });

 it("appends schema and source paragraphs if a custom prompt template omits placeholders", () => {
  const prompt = buildDailyReadingAgentPrompt(article, {
   targetLevel: "HSK4",
   vocabularyCount: 8,
   agentPromptTemplate: "Dịch bài sang tiếng Việt ngắn gọn.",
  });

  expect(prompt).toContain("Dịch bài sang tiếng Việt ngắn gọn.");
  expect(prompt).toContain("FORMAT JSON BẮT BUỘC:");
  expect(prompt).toContain("[source-p2] 双方在数字经济与绿色能源领域开展广泛交流。");
 });

 it("binds a shortcut result to this article while still accepting a plain manual import", () => {
  const prompt = buildDailyReadingAgentPrompt(article, defaultDailyReadingSettings);
  const marker = `HanziHome/${article.article.fingerprint}`;
  const shortcut = buildDailyReadingShortcutPrompt(article, prompt);
  expect(shortcut).toContain(prompt);
  expect(shortcut.endsWith(marker)).toBe(true);
  const json = JSON.stringify({
   vocabulary: { items: [{ hanzi: "经贸", meaningVi: "kinh tế thương mại" }] },
  });
  const result = parseDailyReadingManualEnrichmentImport(`${marker}\r\n${json}`, article);
  expect(result.ok).toBe(true);
  expect(result.translation).toBeNull();
  expect(result.vocabulary?.items[0]?.hanzi).toBe("经贸");
  expect(result).toEqual(parseDailyReadingManualEnrichmentImport(json, article));
  expect(parseDailyReadingManualEnrichmentImport(`HanziHome/another\n${json}`, article).ok).toBe(
   false,
  );
  expect(parseDailyReadingManualEnrichmentImport(`${marker}extra\n${json}`, article).ok).toBe(
   false,
  );
  expect(parseDailyReadingManualEnrichmentImport(`${marker}\n{}`, article).ok).toBe(false);
 });

 it("parses fenced JSON with translation + vocabulary and normalizes ids/orders", () => {
  const raw = [
   "```json",
   JSON.stringify({
    translation: {
     titleVi: "Hợp tác kinh tế thương mại Trung - Việt đón cơ hội mới",
     whyWorthReadingVi: "Cập nhật từ vựng kinh tế song phương.",
     paragraphs: [
      {
       paragraphId: "source-p2",
       vi: "Hai bên triển khai giao lưu rộng rãi trong lĩnh vực kinh tế số và năng lượng xanh.",
       roleVi: "Triển khai",
      },
      {
       paragraphId: "source-p1",
       vi: "Những năm gần đây, hợp tác kinh tế thương mại Trung - Việt tiếp tục sâu sắc hơn.",
      },
     ],
    },
    vocabulary: {
     items: [
      {
       hanzi: "经贸",
       meaningVi: "kinh tế và thương mại",
       meaningInContextVi: "hợp tác kinh tế thương mại song phương",
       categoryVi: "Kinh tế",
      },
      {
       hanzi: "数字经济",
       meaningVi: "kinh tế số",
      },
     ],
    },
   }),
   "```",
  ].join("\n");

  const parsed = parseDailyReadingManualEnrichmentImport(raw, article);

  expect(parsed.ok).toBe(true);
  expect(parsed.error).toBe("");
  expect(parsed.warnings).toEqual([]);
  expect(parsed.translation?.paragraphs.map((item) => item.paragraphId)).toEqual([
   "source-p1",
   "source-p2",
  ]);
  expect(parsed.vocabulary?.items).toEqual([
   {
    id: "vocab-1",
    order: 1,
    hanzi: "经贸",
    meaningVi: "kinh tế và thương mại",
    meaningInContextVi: "hợp tác kinh tế thương mại song phương",
    categoryVi: "Kinh tế",
   },
   {
    id: "vocab-2",
    order: 2,
    hanzi: "数字经济",
    meaningVi: "kinh tế số",
    meaningInContextVi: "kinh tế số",
    categoryVi: "Từ vựng",
   },
  ]);

  expect(parsed.translation).not.toBeNull();
  expect(parsed.vocabulary).not.toBeNull();
  if (parsed.translation !== null && parsed.vocabulary !== null) {
   const updated = dailyReadingSchema.parse({
    ...article,
    enrichment: {
     ...article.enrichment,
     translation: {
      status: "ready",
      data: parsed.translation,
      updatedAt: "2026-12-21T08:10:00.000Z",
      generatedBy: null,
     },
     vocabulary: {
      status: "ready",
      data: parsed.vocabulary,
      updatedAt: "2026-12-21T08:10:00.000Z",
      generatedBy: null,
     },
    },
   });
   const exported = exportDailyReadingManualEnrichmentJson(updated);
   expect(exported).toContain("Hợp tác kinh tế thương mại Trung - Việt");
   expect(exported).toContain("数字经济");
  }
 });

 it("rejects translation JSON with missing or mismatched paragraphIds", () => {
  const missing = parseDailyReadingManualEnrichmentImport(
   JSON.stringify({
    translation: {
     titleVi: "Tiêu đề",
     paragraphs: [{ paragraphId: "source-p1", vi: "Đoạn 1" }],
    },
   }),
   article,
  );
  expect(missing.ok).toBe(false);
  expect(missing.error).toContain("source-p2");

  const unknownId = parseDailyReadingManualEnrichmentImport(
   JSON.stringify({
    translation: {
     titleVi: "Tiêu đề",
     paragraphs: [
      { paragraphId: "source-p1", vi: "Đoạn 1" },
      { paragraphId: "wrong-p2", vi: "Đoạn 2" },
     ],
    },
   }),
   article,
  );
  expect(unknownId.ok).toBe(false);
  expect(unknownId.error).toContain("wrong-p2");
 });
});
