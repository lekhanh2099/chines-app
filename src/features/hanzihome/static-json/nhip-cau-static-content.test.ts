import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
 pairPracticeBlankAnswers,
 textbookLessonToReviewLesson,
} from "../components/business-chinese/business-chinese-study-utils";
import { getTextbookCatalog, getTextbookLesson } from "./business-chinese-static-content";

const expectedVocabularyHashes = [
 "6ebdf9ee41ca7f2df3e067b00adf97635ef78ee5e287b43e5a471358855b1034",
 "9eb159630269d033d78bab2a28e691bf757bccab48cfda5675a5845852a01c19",
 "cc9e15e1b605b1748e17aa6c1e804ddcb599375a61ffeb7830da31b61035552c",
 "b216e92434d1d3ee09b3e6a60d3df5167c992b9323e6f8c39eb17845a97cf3c6",
 "ce96cc1b537c5be72fb98fca7f75540164abc747b7cd407c9da11e1d95b4891b",
 "6b3021dfcd2c1891da1e677fbc1583e71d2fa9722e2441c83a3ab114728ab077",
 "03b81474bbb153418f2e50ba9451f5bdc83e0de583b90306068c6a1becfe7a16",
 "a6e629cc43afae3f88ab4a76cd326575c38bb98cb244d7e99b5e8f66924dab0b",
 "0ebd98be5b8bbfdc928800229acf008e5dff920b52d74ce84cf06bfeb5233498",
 "21b208848d38488d68c74ffdb120b3e4b146ae3b350cc2aac1c685ae4de808cf",
 "5a977f0678060128ac08251439268cbe1001127fe30d6f961d0fc2530c4e45fe",
 "2299423a98781ff163000e0c1a0d58ff2177561afe64cdfa0c2ce3e6fd47b4ad",
 "357f59020a15e461330d61cee554b1d4db4500a5a51fa4609458166ce7c0cc1c",
 "095b312152866ff35d443e546e9edb6a62acc50efd4182cf984e33eea0e515e3",
 "3a506c3b82e583f33f25bc8e79d4c973b9541cd461f74ae21fab433e8f6e65e5",
];

const expectedSectionHashes = [
 "a610081682adf6775b9dcacd9bb7684a5c7afa8d0c1f488eb5c4a70948f11aa7",
 "e8a81a97dffd6fb0e9685a9b42c49dc63369c08f3a2f4dd65351e82b12a3444d",
 "dc2d42e660435fc259786009c47bf8fa17559f806741b12d53f0a4b60d43d915",
 "b5cb685fa20d811ce1331c88d3e9c32d374075d8e196a3b41016fcfe1eb32819",
 "2ee0b16df538451213088af602b6d2825a78d68986cfcbc763e367bddc7489cd",
 "5d5d6ffb63431bebfe83697b0f6b014e1440f4c4de98d17f5b9d63cfad55ef74",
 "7d782fc09c5adfa71170add6136c554e9981439202573facf7e61d128bd64a9d",
 "5a3a21e816810f926e9dad4d9bfe7574a88c174823a486c6a598529491a1da87",
 "9066f0075d9be85e4bbd0dc22a54a85314d7e4f0b4f451870bc7061080eb5715",
 "5e177e85e9241e8b318e65b1c9114a212ebba79386a8d8e9cbf4c7c64d071744",
 "a7aa6d3951c9d8b71ef989d22258ea1d40d11657bcec5e134dc8a1f4181638e7",
 "03430f10f4757aebd6f6998efca209b622b1940f43dfa5fc76a308943536d5b2",
 "2626050887c0d56733112d025a04cf09b0689a5535ab3b9ab382a375e07dce6f",
 "835e89e9d1beed25a1536aa8d00f339277766dc15645d9b122adc34cdd7501cc",
 "0f1b679ab209e5fe12b3e11ac673cbe6755531f92f867b33ae95d9cf722d3316",
];

const lessons = Array.from({ length: 15 }, (_, index) => {
 const lesson = getTextbookLesson("nhip-cau", index + 1);
 if (!lesson) throw new Error(`Missing Nhịp cầu lesson ${index + 1}.`);
 return lesson;
});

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
   lessons.map((lesson) =>
    createHash("sha256")
     .update(
      JSON.stringify(
       lesson.vocab
        .filter((word) => lesson.number >= 11 || !word.id.startsWith(`${lesson.id}-vocab-bo-sung-`))
        .map((word) => [word.hanzi, word.pinyin, word.pos, word.hanviet, word.meaning]),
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
   lessons.map((lesson) => {
    // Recording metadata is locked by the dictation audio tests; this hash locks the text.
    const sections = lesson.sections.map(({ audio: _audio, ...section }) => ({
     ...section,
     blocks: section.blocks.map(({ sentenceAudioCues: _cues, ...block }) =>
      block.id === `${lesson.id}-workbook-vocab`
       ? {
          ...block,
          rows: block.rows
           .filter((row, index) => index === 0 || !row[7])
           .map((row) => row.slice(0, 7)),
         }
       : block,
     ),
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
