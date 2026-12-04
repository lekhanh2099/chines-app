import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
 getBusinessChineseCorpus,
 getBusinessChineseLesson,
 getTextbookCatalogForBookKeys,
} from "./business-chinese-static-content";

const expectedSectionHashes = [
 [
  "business-chinese-tm2-lesson-01",
  "8664803076d850a3c9f9513a2a78958b8b3429aee370eefa39517e35e255a114",
 ],
 [
  "business-chinese-tm2-lesson-02",
  "1022ca7326acc4d9586294a7095bcaaeee339cf88615f9c8652467c5b6429a42",
 ],
 [
  "business-chinese-tm2-lesson-03",
  "79ba3dddde3201d37eed9be8dced7c04bdf7666ac572610e1ec5857cd4b0778a",
 ],
 [
  "business-chinese-tm2-lesson-04",
  "bb49a621a1e3824e746d32e4ff741c48f9a692adb36d88c7dea4abc2fc18e490",
 ],
 [
  "business-chinese-tm2-lesson-05",
  "65dcb3ae7dd368d73404f2111f397d456c9b12d639c131aca5272f8b5f00d75b",
 ],
 [
  "business-chinese-tm2-lesson-06",
  "495100e4e2c84c63eacd838d18533f6169764d78fdbadc5a0b1c0d722661196d",
 ],
 [
  "business-chinese-tm2-lesson-07",
  "6ee968eb829ede09b5a149e9a04962f7f47e943993b841c4d88743f9c3b8154a",
 ],
 [
  "business-chinese-tm2-lesson-08",
  "5e6077da20af6397d48c3e360613a8efa9a306df9b6997c3d3beb4c18a1b8c51",
 ],
 [
  "business-chinese-tm2-lesson-09",
  "e12bcc19d339ed6a9a7982f38eacb017202e2bd3e3653b34d75b707d3cd026bf",
 ],
 [
  "business-chinese-tm2-lesson-10",
  "012ed8ce5fcefbe117de39197b3b329db3bae6b18d7e8d4da3eda9686f84ca00",
 ],
 [
  "business-chinese-tm3-lesson-01",
  "3de0b80a689d38fcce941ef7f54de1c40655dfbeda0ed7cfe45edf1bd1ada5e0",
 ],
 [
  "business-chinese-tm3-lesson-02",
  "9bb4b3784f0087aa5e7087e4ce2a1b2f552fd8b612cddf773e6d4b8d1a6a762e",
 ],
 [
  "business-chinese-tm3-lesson-03",
  "79f53e006b173ffadf2413bbcd672cfc6857ce241f417081d720a8aa9d90b325",
 ],
 [
  "business-chinese-tm3-lesson-04",
  "c46da8c47754e5691e74f84bcfb964081f81673939f639c22ad6590571a7f9a9",
 ],
 [
  "business-chinese-tm3-lesson-05",
  "fa01a87026d292c6129ca68c4028482b83738935a5bb95497564680cbf12bffe",
 ],
 [
  "business-chinese-tm3-lesson-06",
  "7eff3ac26a8e014eeedaebf5d478662f12381f5b0156c206b72b6da40009ae1b",
 ],
 [
  "business-chinese-tm3-lesson-07",
  "41a3ed53e5b47508c3b3fce9b980ffa6260632ff1c9a8c313a88f099e559dd64",
 ],
 [
  "business-chinese-tm3-lesson-08",
  "b5cd34c6e2a011b846aa083aca5fce6b8f253cbb980b2f11bfa26157f9ec5a5b",
 ],
 [
  "business-chinese-tm3-lesson-09",
  "b48958c6e0b094fe16dce27fb4732df120caaf78a7a59c610423e702bda923d8",
 ],
 [
  "business-chinese-tm3-lesson-10",
  "15ba81e14b98a044a369a173e18a12116552987fcb1bfe6f5d876b7ce2ce5ada",
 ],
];

describe("Business Chinese static content", () => {
 it("keeps the reviewed two-book inventory", () => {
  const corpus = getBusinessChineseCorpus();
  const inventory = corpus.books.map((book) => {
   const blocks = book.lessons.flatMap((lesson) =>
    lesson.sections.flatMap((section) => section.blocks),
   );
   return {
    key: book.key,
    lessons: book.lessons.length,
    sections: book.lessons.reduce((total, lesson) => total + lesson.sections.length, 0),
    blocks: blocks.length,
    tables: blocks.filter((block) => block.type === "table").length,
    vocab: book.lessons.reduce((total, lesson) => total + lesson.vocab.length, 0),
   };
  });

  expect(corpus.meta).toMatchObject({ lessonCount: 20, vocabCount: 465 });
  expect(inventory).toEqual([
   { key: "tm2", lessons: 10, sections: 175, blocks: 1983, tables: 102, vocab: 167 },
   { key: "tm3", lessons: 10, sections: 170, blocks: 1890, tables: 111, vocab: 298 },
  ]);
  expect(getTextbookCatalogForBookKeys(["tm2", "tm3"]).map((book) => book.lessons.length)).toEqual([
   10, 10,
  ]);
 });

 it("preserves representative source blocks, tables, and inline exercise answers", () => {
  const tm2Lesson1 = getBusinessChineseLesson("tm2", 1);
  const tm3Lesson1 = getBusinessChineseLesson("tm3", 1);
  if (!tm2Lesson1 || !tm3Lesson1) throw new Error("Expected both representative lessons.");
  const serializedTm2 = JSON.stringify(tm2Lesson1);

  expect(tm2Lesson1.title).toBe("BÀI 1: 订购真丝面料 (Đặt mua vải lụa tơ tằm)");
  expect(tm3Lesson1.title).toBe("BÀI 1: 开户汇款");
  expect(serializedTm2).toContain(
   "我们可以参观一下贵厂吗？ → Viết lại: 我们是否可以参观一下贵厂？",
  );
  expect(serializedTm2).toContain(
   '[["Mục","Nội dung chính"],["Chủ đề","Đặt hàng và thương lượng giá cả với nhà cung cấp"]',
  );
  expect(serializedTm2).toContain("✅ TỔNG KẾT BÀI 1");
 });

 it("removes only the audited export chatter and progress blocks", () => {
  const serialized = JSON.stringify(getBusinessChineseCorpus());

  expect(serialized).not.toContain("Vậy là tôi đã xuất");
  expect(serialized).not.toContain("Vậy là mình đã xuất");
  expect(serialized).not.toContain("TIẾN ĐỘ HOÀN THÀNH");
  expect(serialized).not.toContain("Bạn có muốn tôi tiếp tục xuất");
  expect(serialized).not.toContain("Bạn cần hỗ trợ thêm gì nữa không");
  expect(serialized).not.toContain("Bạn cần thêm bảng tổng hợp nào khác không");
  expect(serialized).not.toContain("TỔNG KẾT TOÀN BỘ QUYỂN 3");
  expect(serialized).toContain("Học idiom trước");
  expect(serialized).toContain("NHÓM 1: IDIOM - THÀNH NGỮ / TỤC NGỮ");
 });

 it("locks the ordered section payload for all twenty lessons", () => {
  const corpus = getBusinessChineseCorpus();
  const actualHashes = corpus.books.flatMap((book) =>
   book.lessons.map((lesson) => {
    const sections = lesson.sections.map((section) => ({
     ...section,
     blocks: section.blocks.map((block) =>
      section.category === "vocab" && block.rows[0]?.[8] === "Nghĩa ví dụ"
       ? {
          ...block,
          rows: block.rows
           .filter((row, index) => index === 0 || !row[6])
           .map((row) => row.slice(0, 6)),
         }
       : block,
     ),
    }));
    return [lesson.id, createHash("sha256").update(JSON.stringify(sections)).digest("hex")];
   }),
  );

  expect(actualHashes).toEqual(expectedSectionHashes);
 });
});
