import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
 pairPracticeBlankAnswers,
 textbookLessonToReviewLesson,
} from "../components/business-chinese/business-chinese-study-utils";
import { getTextbookCatalog, getTextbookLesson } from "./business-chinese-static-content";

const expectedVocabularyHashes = [
 "76b2fbf5704c44d9214fc620a63ac21c4d2a7dfaabff47f4a2d69c95586e98f0",
 "e8bb695d48842699e0be4cda9f151a0df7c2666e0840b57a310b99ec6989b4d4",
 "58f075a835d389e3b0a2fa84c9e78aea4650c68e66f5af0f30471ceb0a1006ce",
 "d45d8faa9aae9803cd377242940ef4e6cf036f3cc46058b9449c6c8b0ecbbf0e",
 "f6e698175b65158fa6ac9eba4d40be7009271b85aeae3a9c09e2a44cb7297a8a",
 "2c19dd9dd3f0f316b8f8db84938cb4dd88abf0cbec228b9afe4a9c2fa629efd0",
 "48ec4e55e74481e3aa252f4e127501e83ecf41fa7d52baafaad96ad583d09be4",
 "855c0d26a61c3f578a96ef4e63b457847cedb204545f910205d8c65605bc5dc2",
 "7b1ca4695d608c55f60111671b75e6f86f60aa82ceccf696ea4c30c67822b315",
 "58706bff00e26dbc423550e411974cdbd1837475ac278045359acc78c1f44c38",
 "76e4c85fba95b13ae560c6d4c1cc2bc5347c3db2591d8b6f5ce64004f1837676",
 "f83f5bfd70bd6b10c4d906b59c5e20e1d25f28cc50a530c125f7de1bf4dfa5c5",
 "4c2166931042f76e1f5558957855a745b0eb74e17bb58d0191c39a0621c7a83b",
 "0f59158280e7f682b882d47a53953e4c0caa8450d0370061db937917a31c7db7",
 "0c1092b3b0da9ab2dea871a72378c77b67fc0073a4c2a0224a6909706cfcb26c",
];

const expectedSectionHashes = [
 "e4fb585068bf6e9bc10b28a1dab870e2bfc2a94a050ce71946ee47fc2f046db2",
 "19731682ac3b4562aa99dd5c1a22dc470935b6ab50682baab6c3da4647d89ef4",
 "68acc8ce974af8bcef3c30110650e9b69f9d0dc98ce0ec6a1210776f060d1569",
 "64149826d2c94e68ebd6487015ebb10576a725271d255a914851ed6bd4940ef7",
 "ff529695add9b4f5605f4f51827b8d954a96a7769cf7ab91dd154a5b6528325c",
 "056613bb6c9d2ef0612a236adf5d63f926a21ef6dc2c95b868f2eb81c8f4de28",
 "5ce5f3ad2bc9b91557ab486c2c55763d4ad556233b6a1265748c7d951264631f",
 "3e1794aa728c125d2ce543d1baa7ecd35965548e7820968738c5fd3734e4108c",
 "8ccbb888544ee5286594a9c23053010cb53406b83afd39eb98dd9c1e41e4046c",
 "f58d70f3f4a033f0b6fbae01c8117f2241ce8e2ae8c4062d823cbde8e3df0dd1",
 "66f7160e07de2d5a09de6990668f8789244855d662ec563b906fdaa413fcbd57",
 "b19ff657e7704742157330ae1ae212e7ff1afead781da848cd8f0cc654b8a5fb",
 "5123bf1f36094140c089c3652f40f6082175e9ccba9955a071fbd245e415674f",
 "8eadf8c4f3e43a1399171f0b1397a273a7a5a3fe288afceadacbc7fb7ee6d7f2",
 "953658657d152b18ad6d5e2678275001d731a43b0831ecf336613eebd136d770",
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
  expect(workbookVocab.filter((word) => !word.pos)).toHaveLength(53);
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
