// Runs in the lesson loaders, in the browser and in the content scripts, so it imports types only.
import type { LessonWord, PlacedWord, StoreWord, TextbookLesson } from "./textbook-catalog";
import type { TextbookLessonSource, WordRow } from "./textbook-source";

/** The column of each part of a word in a table that lists words, by its header; -1 when absent. */
export function wordTableColumns(headers: readonly string[]) {
 const columnOf = (pattern: RegExp) => headers.findIndex((header) => pattern.test(header));
 return {
  hanzi: columnOf(/tiếng trung|giản thể|hán tự|từ vựng|^từ$/iu),
  traditional: columnOf(/phồn thể/iu),
  pinyin: columnOf(/pinyin/iu),
  pos: columnOf(/từ loại/iu),
  hanviet: columnOf(/hán việt/iu),
  meaning: columnOf(/dịch nghĩa|nghĩa tiếng việt|^nghĩa$/iu),
 };
}

/** What one row shows of its word, or of all of them when it teaches several ("fēn / fèn"). */
export function joinStoreWords(words: readonly StoreWord[]) {
 const joined = (values: readonly string[]) => [...new Set(values.filter(Boolean))].join(" / ");
 return {
  hanzi: joined(words.map((word) => word.hanzi)),
  traditional: joined(words.map((word) => word.traditional)),
  pinyin: joined(words.map((word) => word.pinyin)),
  hanviet: joined(words.map((word) => word.hanviet)),
 };
}

/** The words a content row points at. */
export function storeWordsOfRow(
 row: Pick<WordRow, "word" | "otherWords">,
 store: ReadonlyMap<string, StoreWord>,
) {
 return [row.word, ...(row.otherWords ?? [])].map((id) => {
  const word = store.get(id);
  if (!word) throw new Error(`words.json has no word "${id}"`);
  return word;
 });
}

/** The words of a content row as the app shows them there. */
export function placeWords(
 row: Pick<WordRow, "word" | "otherWords">,
 store: ReadonlyMap<string, StoreWord>,
) {
 const words = storeWordsOfRow(row, store);
 return {
  wordId: row.word,
  ...joinStoreWords(words),
  ...(words.length > 1 ? { words } : {}),
 };
}

/** Each word that a row shows. */
export function wordsOfPlace(row: PlacedWord): readonly StoreWord[] {
 return row.words ?? [{ ...row, id: row.wordId }];
}

function lessonWord(row: WordRow, id: string, store: ReadonlyMap<string, StoreWord>): LessonWord {
 return { id, ...placeWords(row, store), pos: row.pos ?? "", meaning: row.meaning ?? "" };
}

/** `rows` with the word columns showing `words`; every other cell stays as it is. */
export function fillWordColumns(rows: TextbookBlock["rows"], words: readonly LessonWord[]) {
 const [headers = [], ...bodyRows] = rows;
 const columns = wordTableColumns(headers);
 return [
  headers,
  ...bodyRows.map((cells, index) => {
   const word = words[index];
   if (!word) return cells;
   return cells.map((cell, column) => {
    if (column === columns.hanzi) return word.hanzi;
    if (column === columns.traditional) return word.traditional;
    if (column === columns.pinyin) return word.pinyin;
    if (column === columns.pos) return word.pos;
    if (column === columns.hanviet) return word.hanviet;
    if (column === columns.meaning) return word.meaning;
    return cell;
   });
  }),
 ];
}

type TextbookBlock = TextbookLesson["sections"][number]["blocks"][number];

/** The rows of a word table: numbered, with the cells its lesson adds and the words filled in. */
function wordTableRows(
 headers: readonly string[],
 rows: readonly WordRow[],
 words: readonly LessonWord[],
) {
 const ownCells = rows.map((row, index) =>
  headers.map((header) => row.cells?.[header] ?? (header === "STT" ? String(index + 1) : "")),
 );
 return fillWordColumns([[...headers], ...ownCells], words);
}

/** A lesson file points at the shared words; this is the lesson with the words written in. */
export function fillLessonWords(
 lesson: TextbookLessonSource,
 store: ReadonlyMap<string, StoreWord>,
): TextbookLesson {
 const vocab = lesson.vocab.map((row) => lessonWord(row, row.id, store));
 return {
  ...lesson,
  vocab,
  sections: lesson.sections.map((section) => ({
   ...section,
   blocks: section.blocks.map(({ words: wordRows, ...block }): TextbookBlock => {
    const [headers = []] = block.rows;
    if (block.listsLessonWords) {
     return { ...block, rows: wordTableRows(headers, lesson.vocab, vocab) };
    }
    if (!wordRows) return block;
    const words = wordRows.map((row, index) =>
     lessonWord(row, `${block.id}-vocab-${index + 1}`, store),
    );
    return { ...block, rows: wordTableRows(headers, wordRows, words), words };
   }),
  })),
 };
}
