import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { VocabularyWordWorkspace } from "./VocabularyWordWorkspace";

vi.mock("@/i18n/navigation", () => ({
 Link: ({ children, href }: ComponentProps<"a">) => createElement("a", { href }, children),
}));
vi.mock("next-intl", async () => {
 const { default: document } = await import("../../../../messages/vi/reader-document.json");
 return {
  useTranslations: () => (key: string) => key,
  useMessages: () => ({ Reader: { document } }),
 };
});
vi.mock("@/features/hanzihome/components/lesson-overview/overview/VocabPreviewRow", () => ({
 VocabVaultToggleButton: () => null,
}));
vi.mock("@/features/hanzihome/listening/MandarinSpeakButton", () => ({
 MandarinSpeakButton: () => null,
}));
vi.mock("@/components/providers/QueryProvider", () => ({
 useClientSession: () => ({ userId: null, isResolved: true }),
}));
vi.mock("@/features/hanzihome/hooks/useLearningState", () => ({
 useLearningState: () => ({
  state: { customVocab: [], settings: {} },
  userId: "",
  isLoading: false,
 }),
 useLearningSettings: () => ({}),
 useWordEdits: () => ({}),
}));

import {
 VOCABULARY_PAGE_SIZE,
 buildVocabularyEntries,
 buildVocabularySearchIndex,
 paginateVocabulary,
 searchVocabularyIndex,
 type VocabularyPlace,
} from "./vocabulary-index";

const word = (id: string, pinyin: string, hanviet: string) => ({
 id,
 hanzi: id.split(" ").at(0) ?? "",
 traditional: "",
 pinyin,
 hanviet,
});

const place = (
 words: VocabularyPlace["words"],
 meaning: string,
 href: string,
): VocabularyPlace => ({
 words,
 occurrence: {
  id: `${href}-${meaning}`,
  wordId: words[0]?.id ?? "",
  meaning,
  pos: "",
  source: { label: href, href },
  isCharacterNote: false,
 },
});

const health = word("健康", "jiànkāng", "Kiện khang");
const entries = buildVocabularyEntries([
 place([health], "sức khỏe", "/radicals"),
 place([health], "Sức khỏe", "/notes"),
 place([health], "sức  khoẻ", "/other"),
 place([health], "khỏe mạnh", "/notes"),
 place([word("休息", "xiūxi", "Hưu tức")], "nghỉ ngơi", "/radicals"),
 place([word("休", "xiū", "Hưu")], "nghỉ", "/radicals"),
]);

describe("unified vocabulary store", () => {
 it("renders every reading with its own lesson meanings on the word page", () => {
  const words = buildVocabularyEntries([
   place([word("行 xíng", "xíng", "Hành")], "đi trong bài một", "/lesson-1"),
   place([word("行", "háng", "Hàng")], "ngành nghề trong bài hai", "/lesson-2"),
  ]);
  const markup = renderToStaticMarkup(
   createElement(
    QueryClientProvider,
    { client: new QueryClient() },
    createElement(VocabularyWordWorkspace, {
     hanzi: "行",
     word: {
      entries: words.map((entry) => ({
       ...entry,
       occurrences: entry.occurrences.map((occurrence) => ({ ...occurrence, examples: [] })),
      })),
      characters: [],
     },
    }),
   ),
  );
  expect(markup).toContain("xíng");
  expect(markup).toContain("háng");
  expect(markup).toContain("đi trong bài một");
  expect(markup).toContain("ngành nghề trong bài hai");
  expect(markup.indexOf("xíng")).toBeLessThan(markup.indexOf("đi trong bài một"));
  expect(markup.indexOf("đi trong bài một")).toBeLessThan(markup.indexOf("háng"));
  expect(markup.indexOf("háng")).toBeLessThan(markup.indexOf("ngành nghề trong bài hai"));
  expect(markup.match(/<h1\b/gu)).toHaveLength(1);
 });

 it("lists each word once with the meaning of every place, in the order the places come", () => {
  expect(entries.map((entry) => entry.id)).toEqual(["健康", "休息", "休"]);
  expect(entries[0]).toMatchObject({
   hanzi: "健康",
   pinyin: "jiànkāng",
   hanViet: "Kiện khang",
  });
  expect(entries[0]?.occurrences.map(({ meaning, source }) => `${source.href} ${meaning}`)).toEqual(
   ["/radicals sức khỏe", "/notes Sức khỏe", "/other sức  khoẻ", "/notes khỏe mạnh"],
  );
 });

 it("leaves out a place that repeats the meaning the word already has in the same source", () => {
  const [entry] = buildVocabularyEntries([
   place([health], "sức khỏe", "/lesson-1"),
   place([health], " Sức khỏe", "/lesson-1"),
   place([health], "sức khỏe", "/lesson-2"),
  ]);
  expect(entry?.occurrences.map((occurrence) => occurrence.source.href)).toEqual([
   "/lesson-1",
   "/lesson-2",
  ]);
 });

 it("gives every word of a shared row the meaning of that row", () => {
  const truyen = word("传", "chuán", "truyền");
  const truyenKy = word("传 zhuàn", "zhuàn", "truyện");
  const words = buildVocabularyEntries([
   place([truyen, truyenKy], "truyền; truyện ký", "/lesson-1"),
   place([truyenKy], "truyện ký", "/lesson-2"),
  ]);
  expect(words.map((entry) => [entry.id, entry.occurrences.length])).toEqual([
   ["传", 1],
   ["传 zhuàn", 2],
  ]);
 });

 it("matches by word, toneless pinyin, Hán-Việt and unaccented meaning, best match first", () => {
  const found = (query: string) =>
   searchVocabularyIndex(buildVocabularySearchIndex(entries), query).map((e) => e.hanzi);

  expect(found("休")).toEqual(["休", "休息"]);
  expect(found("jiankang")).toEqual(["健康"]);
  expect(found("xiu xi")).toEqual(["休息"]);
  expect(found("huu")).toEqual(["休息", "休"]);
  expect(found("suc khoe")).toEqual(["健康"]);
  expect(found("không có")).toEqual([]);
  expect(found("  ")).toEqual(["健康", "休息", "休"]);
 });

 it("clamps the requested page to the available range", () => {
  const many = buildVocabularyEntries(
   Array.from({ length: VOCABULARY_PAGE_SIZE + 5 }, (_, index) =>
    place([word(`字${index}`, "zì", "")], "x", "/radicals"),
   ),
  );

  expect(paginateVocabulary(many, 2)).toMatchObject({ page: 2, pageCount: 2, total: 65 });
  expect(paginateVocabulary(many, 2).items).toHaveLength(5);
  expect(paginateVocabulary(many, 99).page).toBe(2);
  expect(paginateVocabulary(many, Number.NaN).page).toBe(1);
  expect(paginateVocabulary([], 1)).toMatchObject({ page: 1, pageCount: 1, total: 0 });
 });
});
