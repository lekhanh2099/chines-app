import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
 pairPracticeBlankAnswers,
 textbookLessonToReviewLesson,
} from "../components/business-chinese/business-chinese-study-utils";
import { getTextbookCatalog, getTextbookLesson } from "./business-chinese-static-content";
import chineseBridgeSeed from "./nhip-cau.json";
import { textbookBookSourceSchema } from "./textbook-source";

const expectedVocabularyHashes = [
 "e491cba7f55d8dea3663e01422eef79184156560a7cbf7fddec6836c4c5cbbbf",
 "2943b3a19a5280fc08cc08d372c69b3440765c44b64c38b018bff997072e2f87",
 "bcb97d3ef0b187c4df63353c3f54f2999cfd8a0a81a3eb33709858d6d85c3f0f",
 "c3f5e6e53b55c049b5cd6dec75605ab52df114ff6c5af176b364b2bdfb0bbac7",
 "c2a75ab937a2827afa57f8da6338ec23df87d0cf6efa31504cd93727ba25706f",
 "e781d97a2167ea30cfbe65a2b0f336a24f61d73d322edb5811075b5a754b8cd1",
 "b81055aa888afa68be666e9b68922bb1042f7957705be1840fdc73bf61e63b61",
 "7deaa00ee73a027aaac67655c81b625debe3944c409bdb07889800999d700b7a",
 "8707c1af7e909449761813f8045ff58984b06fcff62aff70daa11c3090a9c528",
 "6c41b5ac6a9d88446f9512e54893bf5308a2e0a38ef6f444979cadcbf423dba8",
 "1f3072f012d30412658d1ea14618b5ea29f4fba896180b52acfae4ab77b117cb",
 "400665ac22d91d92fb239d4ba92cf1017b2b20928c173ba16fc3b3f749c6e5d0",
 "7dcaff2d222d6cfc8d59a8409597c5b3bb65459389de81377432c8b477db6fac",
 "aa56d8b631f9fbaae55d3c8798f0fe41063f74d583adce1ca686beb8718ce54f",
 "6c9b2401c5ac1cbd2426aca5daf69f3426119b71ff89facc192b8c73b1ff0f4c",
];

const expectedSectionHashes = [
 "adc8343dbec9cb632883782acd1f41252e7f346385c56a40699a65c2f21a5863",
 "425d574c290221bfc31b390dc9a5fceff3dc1615e0b37604368fd3dce2ced08c",
 "5b1fa700bebb9e291bfb2f1a3e5e7264482fd384d0229273995cd92c2d87b923",
 "3b236bf0e86a3c9ba5c7439dd64a1dc59fc57c5ac2e64cdf45950a545481f175",
 "b8b5a3827e8a8f82937cc6ef25b5cca878d775a0bcb4af74fef5c6e888e14bd1",
 "bf8660b3d181405efb5937e9c450c3a8db425281f0de93de5d7749587783722d",
 "52c2e3ba13bfacb93f214c88286d3fea6999e7c122fa1a127330065e7b8bb532",
 "1cd02e9d489293ed22ae0c0c21995330ad30bedd49182bc0d6896bb60462ca36",
 "7458a1bd1387c115f5bf6882057036e8d6f5faf1e3989972785b3f882694739e",
 "799b7d20a9ed727155283b240fef479883d78d6a7138eaa4500b759be7bceb51",
 "b8668d3d008f4ce780033a0d8532e126f32bd5337917998639ca612ff3828fc5",
 "7ff8e46383ffcb4764c72797f66387eabe48691d728798ff60729d328bcb3e75",
 "7e0a08abd856fb2a883f14394db52889d29df10dcba0e0ed3b59df2c6877557f",
 "6b524b234a002f57cc39d7e39bc608bd3d01b69df2fe24a9655d1d03c45303c3",
 "c46d987e8f3a454715b8cab047bb6646d3ceea23701a50c639b5749f80ebea75",
];

const lessons = Array.from({ length: 15 }, (_, index) => {
 const lesson = getTextbookLesson("nhip-cau", index + 1);
 if (!lesson) throw new Error(`Missing Nhịp cầu lesson ${index + 1}.`);
 return lesson;
});

/**
 * The lessons as their file has them: which word stands where and what it means there. How a word is
 * written and read belongs to words.json and may be corrected there without changing a lesson.
 */
const sourceLessons = textbookBookSourceSchema.parse(chineseBridgeSeed).lessons;

describe("Nhịp cầu static content", () => {
 it("keeps all fifteen lessons and their source vocabulary counts", () => {
  const catalog = getTextbookCatalog().find((book) => book.key === "nhip-cau");
  expect(catalog?.lessons).toHaveLength(15);
  expect(lessons.map((lesson) => lesson.vocab.length)).toEqual([
   70, 54, 75, 71, 71, 69, 65, 65, 67, 59, 75, 63, 84, 75, 68,
  ]);
  expect(lessons.flatMap((lesson) => lesson.vocab)).toHaveLength(1031);
  expect(lessons.map((lesson) => lesson.sections.map((section) => section.category))).toEqual(
   Array.from({ length: 15 }, () => ["text", "vocab", "vocab", "grammar", "text", "practice"]),
  );
  const blocks = lessons.flatMap((lesson) => lesson.sections.flatMap((section) => section.blocks));
  expect(blocks).toHaveLength(6767);
  expect(blocks.filter((block) => block.type === "table")).toHaveLength(70);
  expect(new Set(blocks.map((block) => block.id)).size).toBe(blocks.length);
 });

 it("preserves exact lexical values and order from the workbook and the textbook", () => {
  expect(
   sourceLessons.map((lesson) =>
    createHash("sha256")
     .update(
      JSON.stringify(
       lesson.vocab
        .filter((row) => lesson.number >= 11 || !row.id.startsWith(`${lesson.id}-vocab-bo-sung-`))
        .map((row) => [row.word, row.pos, row.meaning]),
      ),
     )
     .digest("hex"),
   ),
  ).toEqual(expectedVocabularyHashes);
  const workbookVocab = lessons
   .slice(0, 10)
   .flatMap((lesson) =>
    lesson.vocab.filter((word) => !word.id.startsWith(`${lesson.id}-vocab-bo-sung-`)),
   );
  expect(workbookVocab).toHaveLength(581);
  expect(workbookVocab.filter((word) => !word.pos)).toHaveLength(1);
  for (const lesson of lessons) {
   const table = lesson.sections
    .flatMap((section) => section.blocks)
    .find((block) => block.id === `${lesson.id}-workbook-vocab`);
   expect(table?.rows.slice(1).map((row) => row.slice(1, 6))).toEqual(
    lesson.vocab.map((word) => [word.hanzi, word.pinyin, word.pos, word.hanviet, word.meaning]),
   );
   expect(new Set(lesson.vocab.map((word) => `${word.hanzi}:${word.pinyin}`)).size).toBe(
    lesson.vocab.length,
   );
  }
 });

 it("preserves source meanings and tags actual dialogue without treating narrative colons as speakers", () => {
  const reading = lessons.flatMap((lesson) =>
   lesson.sections
    .filter((section) => section.category === "text")
    .flatMap((section) => section.blocks),
  );
  expect(reading).toHaveLength(811);
  expect(reading.filter((block) => block.translation)).toHaveLength(720);
  expect(reading.filter((block) => block.speaker)).toHaveLength(260);
  for (const block of reading) {
   expect(typeof block.translation).toBe("string");
  }
  const narrative = reading.find((block) => block.text.includes("仿佛跳着舞在向我讲述："));
  expect(narrative?.speaker).toBeUndefined();
  expect(narrative?.translation).toContain(":");
  expect(reading.find((block) => block.id === "nhip-cau-lesson-01-source-565")).toMatchObject({
   speaker: "老师",
   text: '同学们，你们知道什么是"东西"吗？',
   translation: 'Các em, các em có biết "đông tây" là gì không?',
  });
 });

 it.each([
  [11, "在北京的一个蔬菜市场"],
  [12, "在我们那村里"],
  [13, "我的家在美国"],
  [14, "人们走过她的帐篷"],
  [15, "李英和做公安工作的老同学钱平一起去看电影"],
 ])("serves the textbook reading for lesson %i", (number, excerpt) => {
  const reading = getTextbookLesson("nhip-cau", number)?.sections[0];
  expect(reading?.category).toBe("text");
  expect(reading?.blocks.some((block) => block.text.includes(excerpt))).toBe(true);
 });

 it.each([11, 12])("shows grammar and exercise vocabulary examples in lesson %i", (number) => {
  const lesson = getTextbookLesson("nhip-cau", number);
  if (!lesson) throw new Error(`Missing Nhịp cầu lesson ${number}.`);
  const examples = textbookLessonToReviewLesson(lesson).vocab.flatMap((word) => word.examples);
  expect(
   examples.filter((example) => ["Ngữ pháp", "Bài tập"].includes(example.source_ref)),
  ).toHaveLength(12);
 });

 it("keeps the textbook collocations in the established lesson format", () => {
  for (const lesson of lessons.slice(10)) {
   const collocations = lesson.sections[2];
   expect(collocations?.category).toBe("vocab");
   for (const block of collocations?.blocks ?? []) {
    expect(block.rows).toEqual([]);
    expect(block.text).not.toMatch(/[［］【】〔〕「」~～]/u);
    if (block.type === "subheading") {
     expect(block.text).toMatch(/^\([一二三四五六七八九十]+\) \p{Script=Han}+ \[[^\]]+\]$/u);
    } else {
     expect(block.type).toBe("paragraph");
    }
   }
  }
  const collocations = getTextbookLesson("nhip-cau", 11)?.sections[2]?.blocks;
  expect(collocations?.slice(0, 4).map((block) => block.text)).toEqual([
   "(一) 检验 [jiǎnyàn]",
   "Động từ đi kèm:",
   "开始检验 (bắt đầu kiểm nghiệm)",
   "进行检验 (tiến hành kiểm nghiệm)",
  ]);
 });

 it("renders transcribed textbook content as native lesson blocks", () => {
  const lesson = getTextbookLesson("nhip-cau", 11);
  expect(lesson?.sections[3]?.blocks[0]?.text).toContain("谁也不知道他想买什么菜");
  expect(lesson?.sections[4]?.blocks.some((block) => block.speaker === "医生")).toBe(true);
  expect(
   lesson?.sections[5]?.blocks.find((block) => block.type === "table")?.rows[1]?.slice(0, 3),
  ).toEqual(["1", "讥笑", "嘲笑"]);
  for (const item of lessons.slice(10)) {
   const blocks = item.sections.flatMap((section) => section.blocks);
   expect(blocks.every((block) => !block.image)).toBe(true);
  }
 });

 it("keeps source supplementary annotations distinct from workbook vocabulary", () => {
  const annotationRows = lessons.flatMap((lesson) => {
   const blocks = lesson.sections
    .filter((section) => section.category === "vocab")
    .flatMap((section) => section.blocks);
   return blocks.flatMap((block, index) =>
    block.text.includes("chú giải bài đọc từ tài liệu gốc (ngoài Excel)")
     ? (blocks[index + 1]?.rows.slice(1) ?? [])
     : [],
   );
  });
  expect(annotationRows).toHaveLength(18);
  expect(annotationRows).toContainEqual([
   "娘家",
   "niángjia",
   "nhà mẹ đẻ (của phụ nữ đã lấy chồng)",
   "nương gia",
  ]);
  const lesson15 = lessons.find((lesson) => lesson.number === 15);
  expect(
   lesson15?.sections
    .flatMap((section) => section.blocks)
    .find((block) => block.id === "nhip-cau-lesson-15-pdf-listening-vocab")?.rows,
  ).toContainEqual(["惭愧", "cánkuì", "xấu hổ", ""]);
  const lesson2 = lessons.find((lesson) => lesson.number === 2);
  expect(lesson2?.vocab.some((word) => word.hanzi === "娘家")).toBe(false);
  expect(JSON.stringify(lessons)).toContain("中国青少年发展基金会");
  expect(JSON.stringify(lessons)).toContain("Tên riêng (专名)");
 });

 it("covers every synonym prompt with a hidden suggested answer", () => {
  const table = getTextbookLesson("nhip-cau", 11)?.sections[5]?.blocks[1];
  expect(table?.type).toBe("table");
  expect(table?.answerColumnIndexes).toEqual([2, 3]);
  expect(table?.rows.slice(1).map((row) => row.slice(1, 3))).toEqual([
   ["讥笑", "嘲笑"],
   ["仔细", "细心"],
   ["灌溉", "浇灌"],
   ["保护", "爱护"],
   ["检验", "检查"],
   ["观察", "察看"],
   ["令", "使"],
   ["交易", "买卖"],
   ["财富", "财产"],
  ]);
 });

 it("keeps the antonym and collocation suggestions hidden in their exercise tables", () => {
  const practice = getTextbookLesson("nhip-cau", 11)?.sections[5];
  const antonyms = practice?.blocks[3];
  const collocations = practice?.blocks[5];
  expect(antonyms?.answerColumnIndexes).toEqual([2, 3]);
  expect(antonyms?.rows.slice(1).map((row) => row[2])).toEqual([
   "老",
   "好",
   "迟钝",
   "生存",
   "马虎",
   "主观",
   "破坏",
   "忽视",
  ]);
  expect(collocations?.answerColumnIndexes).toEqual([4, 5, 6]);
  expect(collocations?.rows.slice(1).map((row) => row.slice(4, 6))).toEqual([
   ["合理消费", "消费水平"],
   ["仔细观察", "观察病情"],
   ["依法保护", "保护环境"],
   ["严重污染", "污染水源"],
   ["比较客观", "客观条件"],
   ["严格检验", "检验质量"],
   ["卫生标准", "标准答案"],
   ["严重后果", "后果严重"],
   ["难以生存", "生存环境"],
  ]);
 });

 it("pairs the new answer suggestions with the correct textbook prompts", () => {
  expect(
   lessons.slice(10).map((lesson) => {
    const practice = lesson.sections[5];
    if (!practice) throw new Error(`Missing practice section for lesson ${lesson.number}.`);
    const { pairedAnswers, consumedAnswerBlockIds } = pairPracticeBlankAnswers(practice.blocks);
    expect(pairedAnswers.get(`${practice.id}-pdf-fill-1`)).toBeTruthy();
    if (lesson.number === 11) {
     expect(pairedAnswers.get(`${practice.id}-pdf-fill-1`)).toBe(
      "还没有经过检验 (Những sản phẩm này vẫn chưa qua kiểm nghiệm nên chưa thể đưa ra thị trường.)",
     );
     expect(pairedAnswers.get(`${practice.id}-pdf-fill-2`)).toBe(
      "还需要进一步检验 (Lý thuyết của bạn có đúng hay không vẫn cần được kiểm nghiệm thêm.)",
     );
    }
    expect(consumedAnswerBlockIds.has(`${practice.id}-pdf-fill-answers`)).toBe(true);
    return pairedAnswers.size;
   }),
  ).toEqual([18, 12, 35, 10, 10]);
 });

 it("renders lesson 11 listening judgments and blanks as native exercises", () => {
  const practice = getTextbookLesson("nhip-cau", 11)?.sections[5];
  const judgments = practice?.blocks.find((block) => block.id.endsWith("-pdf-121"));
  expect(judgments?.type).toBe("table");
  expect(judgments?.answerColumnIndexes).toEqual([2, 3]);
  expect(judgments?.rows.slice(1).map((row) => row[2])).toEqual(["Đ", "S", "S", "Đ", "Đ", "S"]);
  const blanks = [129, 130].map((number) =>
   practice?.blocks.find((block) => block.id.endsWith(`-pdf-${number}`)),
  );
  expect(blanks.map((block) => (block?.text.match(/____/gu) ?? []).length)).toEqual([3, 6]);
 });

 it("uses existing hidden-answer data without inventing listening blanks", () => {
  const practice = lessons.flatMap((lesson) =>
   lesson.sections
    .filter((section) => section.category === "practice")
    .flatMap((section) => section.blocks),
  );
  expect(
   practice.find((block) => block.id === "nhip-cau-lesson-01-source-697")?.answerColumnIndexes,
  ).toEqual([2, 3]);
  expect(practice.find((block) => block.id === "nhip-cau-lesson-06-source-686")?.text).toBe(
   "字谜答案： → 告\n尖\n也",
  );
  const completedListening = practice.filter((block) =>
   block.text.includes("Câu hoàn chỉnh trong tài liệu nguồn; không có vị trí trống"),
  );
  expect(completedListening).toHaveLength(3);
  for (const block of completedListening) expect(block.text).toContain(" → (1)");
 });

 it("locks the reconciled source sections and excludes only export chatter and progress", () => {
  expect(
   sourceLessons.map((lesson) => {
    // Recording metadata is locked by the dictation audio tests; this hash locks the text.
    const sections = lesson.sections.map(({ audio: _audio, ...section }) => ({
     ...section,
     blocks: section.blocks.map(({ sentenceAudioCues: _cues, ...block }) => block),
    }));
    return createHash("sha256").update(JSON.stringify(sections)).digest("hex");
   }),
  ).toEqual(expectedSectionHashes);
  const serialized = JSON.stringify(lessons);
  expect(serialized).not.toContain("ĐÃ HOÀN THÀNH BÀI");
  expect(serialized).not.toContain("Trạng thái");
  expect(serialized).not.toContain("Mức nhớ");
  expect(serialized).not.toContain("_Giữ lần đầu");
 });
});
