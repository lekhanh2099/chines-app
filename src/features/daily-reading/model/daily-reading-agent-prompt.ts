import { z } from "zod";

import { createDailyReadingFingerprint } from "@/features/daily-reading/local/daily-reading.migration";
import { vietnamDailyReadingDateKey } from "@/features/daily-reading/model/daily-reading.scheduler";
import {
 dailyReadingSchema,
 dailyReadingTranslationDataSchema,
 dailyReadingVocabularyDataSchema,
 type DailyReading,
 type DailyReadingLevel,
 type DailyReadingSettings,
 type DailyReadingTopic,
 type DailyReadingTranslationData,
 type DailyReadingVocabularyData,
} from "@/features/daily-reading/model/daily-reading.schemas";

const hanPattern = /[\u3400-\u9fff]/gu;
const estimatedReadingSpeedHanPerMinute = 300;
const MANUAL_SOURCE_URL_PREFIX = "https://manual.local/daily-reading/";
const DEFAULT_MANUAL_ADAPTATION_NOTICE =
 "Bản dịch và từ vựng được nhập thủ công từ agent ngoài; nguyên văn tiếng Trung giữ nguyên.";

export const DAILY_READING_PROMPT_PLACEHOLDERS: readonly string[] = [
 "{{level}}",
 "{{vocabularyCount}}",
 "{{titleZh}}",
 "{{publisher}}",
 "{{paragraphIds}}",
 "{{paragraphs}}",
 "{{jsonSchema}}",
];

export const defaultDailyReadingAgentPromptTemplate = [
 "Bạn là chuyên gia biên soạn tài liệu đọc hiểu tiếng Trung cho người học tiếng Việt trình độ {{level}}.",
 "Hãy dịch nguyên văn bài báo tiếng Trung dưới đây sang tiếng Việt tự nhiên, sát nghĩa và chọn đúng {{vocabularyCount}} từ/cụm từ đắt giá xuất hiện nguyên văn trong bài.",
 "",
 "YÊU CẦU BẮT BUỘC:",
 "- Chỉ trả về DUY NHẤT 1 khối JSON hợp lệ, không thêm lời giải thích, không thêm pinyin.",
 "- Không rút gọn, gộp, tách hay bỏ sót đoạn tiếng Trung nguồn.",
 "- Mảng `translation.paragraphs` phải có ĐẦY ĐỦ và ĐÚNG THỨ TỰ tất cả `paragraphId`: {{paragraphIds}}.",
 "- Mảng `vocabulary.items` gồm từ 1 đến 24 mục (ưu tiên đúng {{vocabularyCount}} mục); mỗi `hanzi` phải xuất hiện nguyên văn trong bài, giải nghĩa chung (`meaningVi`) và nghĩa trong ngữ cảnh bài (`meaningInContextVi`).",
 "",
 "FORMAT JSON BẮT BUỘC (đúng type của app):",
 "{{jsonSchema}}",
 "",
 "BÀI BÁO NGUỒN:",
 "Tiêu đề: {{titleZh}}",
 "Nguồn: {{publisher}}",
 "{{paragraphs}}",
].join("\n");

const manualTranslationParagraphInputSchema = z.strictObject({
 paragraphId: z.string().trim().min(1).max(80),
 vi: z.string().trim().min(1).max(5_000),
 roleVi: z.string().max(500).optional(),
});

const manualTranslationInputSchema = z.strictObject({
 titleVi: z.string().trim().min(1).max(320),
 whyWorthReadingVi: z.string().max(2_000).optional(),
 adaptationNoticeVi: z.string().max(800).optional(),
 paragraphs: z.array(manualTranslationParagraphInputSchema).min(1).max(80),
});

const manualVocabularyItemInputSchema = z.strictObject({
 id: z.string().trim().min(1).max(80).optional(),
 order: z.number().int().positive().optional(),
 hanzi: z.string().trim().min(1).max(24),
 meaningVi: z.string().trim().min(1).max(320),
 meaningInContextVi: z.string().trim().min(1).max(480).optional(),
 categoryVi: z.string().trim().min(1).max(120).optional(),
});

const manualVocabularyInputSchema = z.strictObject({
 items: z.array(manualVocabularyItemInputSchema).min(1).max(24),
});

export const dailyReadingManualEnrichmentImportSchema = z
 .strictObject({
  translation: manualTranslationInputSchema.optional(),
  vocabulary: manualVocabularyInputSchema.optional(),
 })
 .refine((value) => value.translation !== undefined || value.vocabulary !== undefined, {
  message: "JSON cần có ít nhất một trong hai khóa `translation` hoặc `vocabulary`.",
 });

export type DailyReadingManualEnrichmentParseResult = {
 ok: boolean;
 translation: DailyReadingTranslationData | null;
 vocabulary: DailyReadingVocabularyData | null;
 warnings: string[];
 error: string;
};

export function isManualLocalDailyReadingUrl(url: string) {
 return url.startsWith(MANUAL_SOURCE_URL_PREFIX);
}

export function buildDailyReadingAgentJsonSchemaExample(reading: DailyReading) {
 const sampleParagraphIds = reading.article.paragraphs.slice(0, 2).map((paragraph) => paragraph.id);
 const firstId = sampleParagraphIds[0] ?? "source-p1";
 const secondId = sampleParagraphIds[1];
 const exampleParagraphs = [
  {
   paragraphId: firstId,
   vi: "Bản dịch tiếng Việt tự nhiên của đoạn 1",
   roleVi: "Mở bài / Bối cảnh",
  },
  ...(secondId
   ? [
      {
       paragraphId: secondId,
       vi: "Bản dịch tiếng Việt tự nhiên của đoạn 2",
       roleVi: "Triển khai ý chính",
      },
     ]
   : []),
 ];

 return JSON.stringify(
  {
   translation: {
    titleVi: "Tiêu đề tiếng Việt tự nhiên",
    whyWorthReadingVi: "1-2 câu ngắn giải thích nội dung chính của bài",
    paragraphs: exampleParagraphs,
   },
   vocabulary: {
    items: [
     {
      hanzi: "关键词",
      meaningVi: "nghĩa tiếng Việt phổ thông",
      meaningInContextVi: "nghĩa cụ thể trong câu của bài đọc",
      categoryVi: "Chủ đề / Từ loại",
     },
    ],
   },
  },
  null,
  2,
 );
}

export function buildDailyReadingAgentPrompt(
 reading: DailyReading,
 settings: Pick<DailyReadingSettings, "targetLevel" | "vocabularyCount" | "agentPromptTemplate">,
) {
 const level = reading.classification.targetLevel ?? settings.targetLevel;
 const paragraphIds = reading.article.paragraphs.map((paragraph) => paragraph.id).join(", ");
 const paragraphs = reading.article.paragraphs
  .map((paragraph) => `[${paragraph.id}] ${paragraph.zh}`)
  .join("\n\n");
 const jsonSchema = buildDailyReadingAgentJsonSchemaExample(reading);
 const template = settings.agentPromptTemplate.trim() || defaultDailyReadingAgentPromptTemplate;

 const replacements: ReadonlyArray<readonly [string, string]> = [
  ["{{level}}", level],
  ["{{vocabularyCount}}", String(settings.vocabularyCount)],
  ["{{titleZh}}", reading.article.titleZh],
  ["{{publisher}}", reading.source.publisher],
  ["{{paragraphIds}}", paragraphIds],
  ["{{paragraphs}}", paragraphs],
  ["{{jsonSchema}}", jsonSchema],
 ];

 let rendered = template;
 for (const [token, value] of replacements) {
  rendered = rendered.split(token).join(value);
 }

 const additions: string[] = [];
 if (!template.includes("{{jsonSchema}}")) {
  additions.push(`FORMAT JSON BẮT BUỘC:\n${jsonSchema}`);
 }
 if (!template.includes("{{paragraphs}}")) {
  additions.push(
   `BÀI BÁO NGUỒN:\nTiêu đề: ${reading.article.titleZh}\nNguồn: ${reading.source.publisher}\n${paragraphs}`,
  );
 }

 return additions.length > 0 ? `${rendered}\n\n${additions.join("\n\n")}` : rendered;
}

export function buildDailyReadingShortcutPrompt(reading: DailyReading, prompt: string) {
 return [
  prompt,
  "",
  "Khi chuyển kết quả qua Phím tắt, đặt mã bài dưới đây ở dòng đầu tiên, sau đó xuống dòng và trả nguyên khối JSON theo mẫu. Không đưa mã bài vào JSON.",
  `HanziHome/${reading.article.fingerprint}`,
 ].join("\n");
}

function stripJsonCodeFence(raw: string) {
 const trimmed = raw.trim();
 const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/iu.exec(trimmed);
 return fenceMatch?.[1]?.trim() ?? trimmed;
}

function formatZodError(error: z.ZodError) {
 return error.issues
  .slice(0, 4)
  .map((issue) => {
   const path = issue.path.length > 0 ? issue.path.join(".") : "root";
   return `${path}: ${issue.message}`;
  })
  .join(" | ");
}

function parseFailure(error: string): DailyReadingManualEnrichmentParseResult {
 return {
  ok: false,
  translation: null,
  vocabulary: null,
  warnings: [],
  error,
 };
}

export function parseDailyReadingManualEnrichmentImport(
 rawInput: string,
 reading: DailyReading,
): DailyReadingManualEnrichmentParseResult {
 const text = rawInput.trim();
 const marker = `HanziHome/${reading.article.fingerprint}`;
 if (text.startsWith("HanziHome/") && text.split("\n", 1)[0]?.trim() !== marker) {
  return parseFailure("Kết quả Phím tắt không khớp với bài đang mở.");
 }
 const cleaned = stripJsonCodeFence(text.startsWith(marker) ? text.slice(marker.length) : text);
 if (cleaned.length === 0) {
  return parseFailure("Hãy dán JSON kết quả từ agent trước khi lưu.");
 }

 let validated: ReturnType<typeof dailyReadingManualEnrichmentImportSchema.safeParse>;
 try {
  validated = dailyReadingManualEnrichmentImportSchema.safeParse(JSON.parse(cleaned));
 } catch (error) {
  return parseFailure(
   error instanceof Error
    ? `JSON không hợp lệ: ${error.message}`
    : "Không thể phân tích cú pháp JSON.",
  );
 }

 if (!validated.success) {
  return parseFailure(`JSON chưa đúng cấu trúc của app: ${formatZodError(validated.error)}`);
 }

 const warnings: string[] = [];
 let translation: DailyReadingTranslationData | null = null;
 let vocabulary: DailyReadingVocabularyData | null = null;

 if (validated.data.translation !== undefined) {
  const expectedIds = reading.article.paragraphs.map((paragraph) => paragraph.id);
  const expectedSet = new Set(expectedIds);
  const incomingById = new Map<string, (typeof validated.data.translation.paragraphs)[number]>();

  for (const paragraph of validated.data.translation.paragraphs) {
   if (!expectedSet.has(paragraph.paragraphId)) {
    return parseFailure(
     `paragraphId "${paragraph.paragraphId}" không tồn tại trong bài nguồn (${expectedIds.join(", ")}).`,
    );
   }
   if (incomingById.has(paragraph.paragraphId)) {
    return parseFailure(
     `paragraphId "${paragraph.paragraphId}" bị lặp lại trong translation.paragraphs.`,
    );
   }
   incomingById.set(paragraph.paragraphId, paragraph);
  }

  const missingIds = expectedIds.filter((id) => !incomingById.has(id));
  if (missingIds.length > 0) {
   return parseFailure(`Thiếu bản dịch cho đoạn: ${missingIds.join(", ")}.`);
  }

  const orderedParagraphs = expectedIds.flatMap((id) => {
   const match = incomingById.get(id);
   if (match === undefined) return [];
   return [
    {
     paragraphId: id,
     vi: match.vi,
     roleVi: match.roleVi?.trim() ?? "",
    },
   ];
  });

  translation = dailyReadingTranslationDataSchema.parse({
   titleVi: validated.data.translation.titleVi,
   whyWorthReadingVi: validated.data.translation.whyWorthReadingVi?.trim() ?? "",
   adaptationNoticeVi:
    validated.data.translation.adaptationNoticeVi?.trim() || DEFAULT_MANUAL_ADAPTATION_NOTICE,
   paragraphs: orderedParagraphs,
  });
 }

 if (validated.data.vocabulary !== undefined) {
  const fullText = [
   reading.article.titleZh,
   ...reading.article.paragraphs.map((paragraph) => paragraph.zh),
  ].join("\n");
  const seen = new Set<string>();
  const normalizedItems: DailyReadingVocabularyData["items"] = [];
  const missingInArticle: string[] = [];

  for (const item of validated.data.vocabulary.items) {
   if (seen.has(item.hanzi)) {
    warnings.push(`Bỏ qua từ bị trùng: ${item.hanzi}`);
    continue;
   }
   seen.add(item.hanzi);
   if (!fullText.includes(item.hanzi)) {
    missingInArticle.push(item.hanzi);
   }
   const index = normalizedItems.length + 1;
   normalizedItems.push({
    id: item.id ?? `vocab-${index}`,
    order: index,
    hanzi: item.hanzi,
    meaningVi: item.meaningVi,
    meaningInContextVi: item.meaningInContextVi?.trim() || item.meaningVi,
    categoryVi: item.categoryVi?.trim() || "Từ vựng",
   });
  }

  if (normalizedItems.length === 0) {
   return parseFailure("Danh sách từ vựng không được để trống.");
  }

  if (missingInArticle.length > 0) {
   warnings.push(
    `Một số từ không khớp nguyên văn 100% trong bài nhưng vẫn được lưu: ${missingInArticle.slice(0, 5).join(", ")}`,
   );
  }

  vocabulary = dailyReadingVocabularyDataSchema.parse({
   items: normalizedItems,
  });
 }

 return {
  ok: true,
  translation,
  vocabulary,
  warnings,
  error: "",
 };
}

export function exportDailyReadingManualEnrichmentJson(reading: DailyReading) {
 const translation =
  reading.enrichment.translation.status === "ready"
   ? {
      titleVi: reading.enrichment.translation.data.titleVi,
      whyWorthReadingVi: reading.enrichment.translation.data.whyWorthReadingVi,
      paragraphs: reading.enrichment.translation.data.paragraphs,
     }
   : undefined;
 const vocabulary =
  reading.enrichment.vocabulary.status === "ready"
   ? {
      items: reading.enrichment.vocabulary.data.items.map((item) => ({
       hanzi: item.hanzi,
       meaningVi: item.meaningVi,
       meaningInContextVi: item.meaningInContextVi,
       categoryVi: item.categoryVi,
      })),
     }
   : undefined;

 return JSON.stringify(
  {
   ...(translation !== undefined ? { translation } : {}),
   ...(vocabulary !== undefined ? { vocabulary } : {}),
  },
  null,
  2,
 );
}

function splitManualChineseParagraphs(bodyZh: string) {
 return bodyZh
  .replace(/\r\n?/gu, "\n")
  .split(/\n+/u)
  .map((line) => line.trim())
  .filter((line) => line.length > 0)
  .slice(0, 80);
}

export function buildManualDailyReadingArticle(input: {
 titleZh: string;
 bodyZh: string;
 publisher?: string;
 sourceUrl?: string;
 topic: DailyReadingTopic;
 targetLevel: DailyReadingLevel;
 now?: Date;
}): DailyReading {
 const paragraphsZh = splitManualChineseParagraphs(input.bodyZh);
 if (paragraphsZh.length === 0) {
  throw new Error("Hãy dán ít nhất một đoạn văn tiếng Trung.");
 }
 const hanCharacterCount = paragraphsZh.reduce(
  (total, paragraph) => total + (paragraph.match(hanPattern)?.length ?? 0),
  0,
 );
 if (hanCharacterCount === 0) {
  throw new Error("Nội dung dán vào chưa có ký tự chữ Hán.");
 }

 const trimmedTitle = input.titleZh.trim();
 const titleZh = trimmedTitle || (paragraphsZh[0]?.slice(0, 60) ?? "Bài đọc tiếng Trung");
 const now = input.now ?? new Date();
 const capturedAt = now.toISOString();
 const publishedDate = vietnamDailyReadingDateKey(now);
 const normalizedSourceUrl = input.sourceUrl?.trim() ?? "";
 const draftFingerprint = createDailyReadingFingerprint({
  sourceUrl: normalizedSourceUrl || MANUAL_SOURCE_URL_PREFIX,
  titleZh,
  paragraphsZh,
 });
 const resolvedUrl = normalizedSourceUrl || `${MANUAL_SOURCE_URL_PREFIX}${draftFingerprint}`;
 const fingerprint = createDailyReadingFingerprint({
  sourceUrl: resolvedUrl,
  titleZh,
  paragraphsZh,
 });
 const publisher = input.publisher?.trim() || "Nhập thủ công";
 const estimatedMinutes = Math.min(
  60,
  Math.max(1, Math.ceil(hanCharacterCount / estimatedReadingSpeedHanPerMinute)),
 );

 return dailyReadingSchema.parse({
  schemaVersion: "2.0.0",
  id: `daily:${publishedDate}:${fingerprint}`,
  publishedDate,
  capturedAt,
  releaseKind: "manual",
  provenance: "source-captured",
  source: {
   titleZh,
   publisher,
   url: resolvedUrl,
   publishedAt: capturedAt,
   capturedAt,
  },
  article: {
   titleZh,
   paragraphs: paragraphsZh.map((zh, index) => ({
    id: `source-p${index + 1}`,
    order: index + 1,
    zh,
   })),
   hanCharacterCount,
   fingerprint,
  },
  classification: {
   topic: input.topic,
   targetLevel: input.targetLevel,
   estimatedLevel: null,
  },
  estimatedMinutes,
  enrichment: {
   translation: { status: "idle" },
   vocabulary: { status: "idle" },
   grammar: { status: "idle" },
   questions: { status: "idle" },
  },
 });
}
