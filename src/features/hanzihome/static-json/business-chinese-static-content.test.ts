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
  "c9fef85a7faefa07b35181d12fec29db25545133a32ad78e216a692577f212c8",
 ],
 [
  "business-chinese-tm2-lesson-02",
  "5f5200746d281f5116063f5b448d671c6eaa25a36ee531a5ad4d8922edf583bc",
 ],
 [
  "business-chinese-tm2-lesson-03",
  "1d3a2d4584bacdc02437f74a0d50a0a334b3b4be589b57ba860270926fc4ab39",
 ],
 [
  "business-chinese-tm2-lesson-04",
  "5df2f891a58423e7f09476d93a110a500b79880ba1e0c5c1f50511a6cc8f845e",
 ],
 [
  "business-chinese-tm2-lesson-05",
  "4bcc897cd6b50c28be7fcece64b84adcefcd655d144d8465699c4f6ffe0a55aa",
 ],
 [
  "business-chinese-tm2-lesson-06",
  "91523d82b29b65f190e71449c256807fd24ffab2089762a6dc31650b500dbff1",
 ],
 [
  "business-chinese-tm2-lesson-07",
  "b88db1182ac97834c0211d3f57262ca5327a94ee6ad5a566a66a8931a7ab2784",
 ],
 [
  "business-chinese-tm2-lesson-08",
  "e5d2f6f4bf4fc2f71872a91ac9717200ea44660df3ca2c14d8b9ffa6192d2ab0",
 ],
 [
  "business-chinese-tm2-lesson-09",
  "4a13909be4054afb435a7d44c50e173d78616db4b409ee8d163413da31b439da",
 ],
 [
  "business-chinese-tm2-lesson-10",
  "012ed8ce5fcefbe117de39197b3b329db3bae6b18d7e8d4da3eda9686f84ca00",
 ],
 [
  "business-chinese-tm3-lesson-01",
  "5da91ffad11d2578cf3634a7563a7096293c9826bd17d6e89f950e2c56950d20",
 ],
 [
  "business-chinese-tm3-lesson-02",
  "91e75be5094296d68e64cde5837f59e10f6879d4192bb6cc9a38a2a80a5a2f2e",
 ],
 [
  "business-chinese-tm3-lesson-03",
  "428a99cf3e6360e01f20a691d34a4972ee743565a1aaf885c6fa4519389f4b25",
 ],
 [
  "business-chinese-tm3-lesson-04",
  "427b1204a5dc1bdce924729f30b6fee1a9f782402080413b9e7b11a20c26ee8d",
 ],
 [
  "business-chinese-tm3-lesson-05",
  "c1ceb0510e9bcf040385626c69fb9b1676d70bf270d8389ee853e7d7ec18bf20",
 ],
 [
  "business-chinese-tm3-lesson-06",
  "7038947286af02d945f083c2defe1c8656ea8a6babe3936893ec6de13c293e94",
 ],
 [
  "business-chinese-tm3-lesson-07",
  "242258d63dbf37e0b1ff35f7e9f74d342dc1937684306d4d34ab8a59b31979ff",
 ],
 [
  "business-chinese-tm3-lesson-08",
  "d74644faf870e07a5e1230a8eaa86d4943990666781af7efaf7b3b5cb707d2d1",
 ],
 [
  "business-chinese-tm3-lesson-09",
  "5d20e2fc50be5ba2adbc8503be000fbc847f82204d2144aab2b24e134afc7c09",
 ],
 [
  "business-chinese-tm3-lesson-10",
  "f62a61c7957c0c8a735d34f70d9c7323df8e24ef4dd45a3190fc765bea8de343",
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
    // Recording metadata is locked by the dictation audio tests; this hash locks the text.
    const sections = lesson.sections.map(({ audio: _audio, ...section }) => ({
     ...section,
     blocks: section.blocks.map(({ sentenceAudioCues: _cues, ...block }) =>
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
