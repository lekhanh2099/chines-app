import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import {
 getBusinessChineseCorpus,
 getTextbookLesson,
 getTextbookCatalogForBookKeys,
} from "./business-chinese-static-content";
import businessChineseSeed from "./business-chinese.json";
import { textbookBookSourceSchema } from "./textbook-source";

/**
 * The lessons as their file has them: which word stands where and what it means there. How a word is
 * written and read belongs to words.json and may be corrected there without changing a lesson.
 */
const sourceLessons = businessChineseSeed.books.flatMap(
 (book) => textbookBookSourceSchema.parse(book).lessons,
);

const expectedSectionHashes = [
 [
  "business-chinese-tm2-lesson-01",
  "ebdd52bace89d3680c150f5196750441e4d36a7db6492f2aed85635f39ab6731",
 ],
 [
  "business-chinese-tm2-lesson-02",
  "d31fcbe3ab383a0e8ddca4f378c2fb28099932c85d8e095d73bed9092697bd1c",
 ],
 [
  "business-chinese-tm2-lesson-03",
  "75fba7e1d54c0ac3b61d4a9e3832b1675fb671ba1340a3383b5b7cd6493b5e42",
 ],
 [
  "business-chinese-tm2-lesson-04",
  "2db1922437e0f03aa582b3bb36a964a1fd6c7d5444e63da818c64afd43b68690",
 ],
 [
  "business-chinese-tm2-lesson-05",
  "1cce8dd3648b74006e17514905386262f44e4a99cd78a2d13e27582f4ac4bb18",
 ],
 [
  "business-chinese-tm2-lesson-06",
  "9d29b674fff77e3e895ab2750156440c4ec980e747b0ac3b86bee1c253288188",
 ],
 [
  "business-chinese-tm2-lesson-07",
  "ee9d0fbce983e8cac30a4ad93357af9563c3e6e46251e129c2c63410bd83b511",
 ],
 [
  "business-chinese-tm2-lesson-08",
  "b6c919d13c3c01dd6ba56e5e6287489d9c38c6e32da59f10e655d6e29fc158d4",
 ],
 [
  "business-chinese-tm2-lesson-09",
  "29e71e21d367d1a1b770e6a3ec821b428ccf543ba71d63e17a1285bf583fa3ab",
 ],
 [
  "business-chinese-tm2-lesson-10",
  "91b0cf80f8effa4d60454eb7a6a5497cbf187fa6f3ea7b4c19a0e38857f972a7",
 ],
 [
  "business-chinese-tm3-lesson-01",
  "d957c0a49b2d3415ca4982354b4a8476bdff4e68b71b5aa5f30d69d0ae6379bd",
 ],
 [
  "business-chinese-tm3-lesson-02",
  "d9a435a307968ecf3e40d21063a6381f5541b8c5d83b2e7d2fa4d61f584b8e62",
 ],
 [
  "business-chinese-tm3-lesson-03",
  "7551afa64cf0cec7514d8b704c6e456e3df085c15fc37ab298e25db84ca7aa28",
 ],
 [
  "business-chinese-tm3-lesson-04",
  "2b8a1f258a44fd8d4d2b041a62d9e2cb6595ac87d050bbc5121928bedb802009",
 ],
 [
  "business-chinese-tm3-lesson-05",
  "10a1a89fa8e7143518edb473af67749730f94295e0999e8579acf8534a368c04",
 ],
 [
  "business-chinese-tm3-lesson-06",
  "768adb8fb0644d563748a9770625afca61883bd9084d5deb0d3b83fa0434da83",
 ],
 [
  "business-chinese-tm3-lesson-07",
  "f708ed36794d8c937dc5ff8cd800af1209cd3317d0f8bb888481869bb062b88f",
 ],
 [
  "business-chinese-tm3-lesson-08",
  "e98246e931f34ffc3a23c365a399506a4a96b1cef6e3d8f4a939a2c138bdd52e",
 ],
 [
  "business-chinese-tm3-lesson-09",
  "f676af9e16ee4e95a32250c14e867359acae4c38b839b6b818d0207a1b41fe38",
 ],
 [
  "business-chinese-tm3-lesson-10",
  "d6c9744667e71a31d53b9d7aca790a10b336096ed1456f4f0b00f10c6c27279b",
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
  const tm2Lesson1 = getTextbookLesson("tm2", 1);
  const tm3Lesson1 = getTextbookLesson("tm3", 1);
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
  const actualHashes = sourceLessons.map((lesson) => {
   // Recording metadata is locked by the dictation audio tests; this hash locks the text.
   const sections = lesson.sections.map(({ audio: _audio, ...section }) => ({
    ...section,
    blocks: section.blocks.map(({ sentenceAudioCues: _cues, ...block }) => block),
   }));
   return [lesson.id, createHash("sha256").update(JSON.stringify(sections)).digest("hex")];
  });

  expect(actualHashes).toEqual(expectedSectionHashes);
 });
});
