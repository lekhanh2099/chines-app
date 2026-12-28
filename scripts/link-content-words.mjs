// Every word the app teaches is written once, in static-json/words.json: its characters, pinyin and
// Hán-Việt. Lessons, drills and word lists point at it by id and keep only what is their own, the
// meaning and part of speech the word has there.
//
// New content may be written with whole words ({id, hanzi, pinyin, hanviet, pos, meaning}). This
// script turns them into references, adds the words the store does not have and prints every value
// that differed from the store, because the store's value is the one shown from then on.
//
// Run: npm run content:words   (--check fails when content still carries a copy of a word, points at
// a missing word, or the store lists a word twice)
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { wordTableColumns } from "../src/features/hanzihome/static-json/lesson-words.ts";
import { wordPinyinKey } from "../src/features/hanzihome/vocabulary-index/word-key.ts";
import { blocksOf, lessonsOf } from "./content-words.mjs";

const CONTENT_DIR = path.resolve(import.meta.dirname, "../src/features/hanzihome/static-json");
const WORDS_FILE = "words.json";
const SHARED_FIELDS = ["traditional", "pinyin", "hanviet"];

const splitList = (text, separator) =>
 text
  .split(separator)
  .map((part) => part.trim())
  .filter(Boolean);
/** A reading without the differences that carry no meaning: case, spaces, hyphens, apostrophes. */
const readingOf = (pinyin) =>
 pinyin
  .normalize("NFC")
  .toLowerCase()
  .replace(/[\s'’·.…,，《》()（）-]+/gu, "");

export function createWordStore(words) {
 const byId = new Map(words.map((word) => [word.id, word]));
 const byHanzi = Map.groupBy(words, (word) => word.hanzi);
 const added = [];
 const differences = [];

 const findExact = (hanzi, pinyin) =>
  (byHanzi.get(hanzi) ?? []).find((word) => readingOf(word.pinyin) === readingOf(pinyin));
 const find = (hanzi, pinyin) => {
  const candidates = byHanzi.get(hanzi) ?? [];
  if (!pinyin) return candidates[0];
  const exact = findExact(hanzi, pinyin);
  if (exact || [...hanzi].length === 1) return exact;
  // Spellings of one reading: a neutral tone, 一 and 不 as written or as spoken.
  const key = wordPinyinKey(hanzi, pinyin);
  return candidates.find((word) => wordPinyinKey(hanzi, word.pinyin) === key);
 };

 /** The id of a word, which joins the store when it is new. */
 const link = ({ hanzi, ...fields }, where) => {
  const known = find(hanzi, fields.pinyin);
  if (!known) {
   const id = byHanzi.has(hanzi) ? `${hanzi} ${fields.pinyin.replace(/\s+/gu, "")}` : hanzi;
   const word = { id, hanzi, ...fields };
   byId.set(id, word);
   byHanzi.set(hanzi, [...(byHanzi.get(hanzi) ?? []), word]);
   added.push(word);
   return id;
  }
  for (const field of SHARED_FIELDS) {
   const value = fields[field] ?? "";
   if (!value) continue;
   if (!known[field]) known[field] = value;
   else if (value !== known[field]) {
    differences.push({ where, id: known.id, field, was: value, now: known[field] });
   }
  }
  return known.id;
 };

 /**
  * The words of one row. A row may teach two words ("样子 / 样") or several readings of one
  * written form ("fēn / fèn"); spellings of the same reading stay one word.
  */
 const linkRow = ({ hanzi, traditional = "", pinyin = "", hanviet = "" }, where) => {
  const forms = splitList(hanzi, " / ");
  const readings = hanzi.includes("/") && forms.length === 1 ? [pinyin] : splitList(pinyin, "/");
  const hanviets = splitList(hanviet, "/");
  if (readings.length > 1) {
   const parts = readings.map((reading, index) => ({
    hanzi: forms.length === 1 ? hanzi : forms[index],
    pinyin: reading,
    hanviet:
     hanviets.length === readings.length ? hanviets[index] : forms.length === 1 ? hanviet : "",
   }));
   const areWords =
    forms.length === readings.length ||
    (forms.length === 1 &&
     ([...hanzi].length === 1 || parts.every((part) => findExact(part.hanzi, part.pinyin))));
   if (areWords) return parts.map((part) => link({ traditional: "", ...part }, where));
  }
  return [link({ hanzi, traditional, pinyin, hanviet }, where)];
 };
 return { byId, added, differences, linkRow };
}

/** A row that points at the shared words and keeps what the word means in this place. */
const wordRow = ([word, ...otherWords], own) => ({
 word,
 ...(otherWords.length > 0 ? { otherWords } : {}),
 ...own,
});

/**
 * The rows of a table that lists words become references; the table keeps its header. A table that
 * repeats the lesson's own words follows `vocab` instead of listing them a second time.
 */
function linkTable(block, lesson, store) {
 const [headers = [], ...rows] = block.rows;
 const columns = wordTableColumns(headers);
 const isWordTable = block.type === "table" && columns.hanzi >= 0 && columns.pinyin >= 0;
 if (!isWordTable || rows.length === 0 || block.listsLessonWords) return;

 const cell = (row, field) => row[columns[field]] ?? "";
 const wordColumns = Object.values(columns);
 /** What a row adds beside its word; the loader numbers the rows by itself. */
 const ownCells = (row, index) => {
  const cells = headers.flatMap((header, column) => {
   const value = row[column] ?? "";
   const numbered = header === "STT" ? String(index + 1) : "";
   return wordColumns.includes(column) || value === numbered ? [] : [[header, value]];
  });
  return cells.length > 0 ? { cells: Object.fromEntries(cells) } : {};
 };

 block.rows = [headers];
 const repeatsVocabulary =
  rows.length === lesson.vocab.length &&
  rows.every((row, index) =>
   ["hanzi", "pinyin"].every((field) => cell(row, field) === lesson.vocab[index][field]),
  );
 if (repeatsVocabulary) {
  block.listsLessonWords = true;
  for (const [index, row] of rows.entries()) {
   const { cells } = ownCells(row, index);
   if (cells) lesson.vocab[index].cells = { ...lesson.vocab[index].cells, ...cells };
  }
  return;
 }
 const listed = block.words ?? [];
 block.words = [
  ...listed,
  ...rows.map((row, index) =>
   wordRow(
    store.linkRow(
     Object.fromEntries(["hanzi", ...SHARED_FIELDS].map((field) => [field, cell(row, field)])),
     `${block.id} row ${listed.length + index + 1}`,
    ),
    {
     ...(cell(row, "pos") ? { pos: cell(row, "pos") } : {}),
     ...(cell(row, "meaning") ? { meaning: cell(row, "meaning") } : {}),
     ...ownCells(row, listed.length + index),
    },
   ),
  ),
 ];
}

function linkLesson(lesson, store) {
 for (const block of blocksOf(lesson)) linkTable(block, lesson, store);
 lesson.vocab = lesson.vocab.map((row) => {
  if (row.hanzi === undefined) return row;
  const { id, hanzi, traditional, pinyin, hanviet, ...own } = row;
  const ids = store.linkRow({ hanzi, traditional, pinyin, hanviet }, id ?? lesson.id);
  return { ...(id ? { id } : {}), ...wordRow(ids, own) };
 });
}

/** Replaces the whole words of one content file by references; true when the file lists words. */
export function linkContent(content, store) {
 const lessons = lessonsOf(content);
 for (const lesson of lessons) linkLesson(lesson, store);
 for (const group of content.groups ?? []) {
  group.items = group.items.map((row) => {
   if (row.hanzi === undefined) return row;
   const { id, hanzi, pinyin, ...own } = row;
   return { id, ...wordRow(store.linkRow({ hanzi, pinyin }, id), own) };
  });
 }
 const seed = content.canonical;
 if (seed) {
  seed.vocabItems = seed.vocabItems.map((row) => {
   if (row.word === undefined) return row;
   const linked = {};
   for (const [field, value] of Object.entries(row)) {
    if (field === "word") {
     [linked.word_id] = store.linkRow(
      { hanzi: row.word, pinyin: row.pinyin, hanviet: row.han_viet },
      row.id,
     );
    } else if (field !== "pinyin" && field !== "han_viet") linked[field] = value;
   }
   return linked;
  });
 }
 return lessons.length > 0 || Boolean(content.groups) || Boolean(seed);
}

/** Every word id a content file uses, with the place that uses it. */
function wordReferences(content) {
 const ofRow = (row, where) =>
  [row.word, ...(row.otherWords ?? [])].map((id) => ({ id, where: row.id ?? where }));
 return [
  ...lessonsOf(content).flatMap((lesson) => [
   ...lesson.vocab.flatMap((row) => ofRow(row, lesson.id)),
   ...blocksOf(lesson).flatMap((block) =>
    (block.words ?? []).flatMap((row) => ofRow(row, block.id)),
   ),
  ]),
  ...(content.groups ?? []).flatMap((group) => group.items.flatMap((row) => ofRow(row, group.id))),
  ...(content.canonical?.vocabItems ?? []).map((row) => ({ id: row.word_id, where: row.id })),
 ];
}

/** Word tables whose rows the app would not show, and cells no table of the lesson has a column for. */
function tableProblems(file, lesson) {
 const tables = blocksOf(lesson).filter((block) => block.words || block.listsLessonWords);
 const shown = (row, headers, where) =>
  Object.keys(row.cells ?? {})
   .filter((header) => !headers.includes(header))
   .map((header) => `${file}: ${where} has a "${header}" its table has no column for`);
 const lessonHeaders = tables
  .filter((block) => block.listsLessonWords)
  .flatMap((block) => block.rows[0] ?? []);
 return [
  ...tables
   .filter((block) => block.rows.length !== 1)
   .map((block) => `${file}: ${block.id} must keep its header only, its words are listed as ids`),
  ...tables.flatMap((block) =>
   (block.words ?? []).flatMap((row) => shown(row, block.rows[0] ?? [], block.id)),
  ),
  ...lesson.vocab.flatMap((row) => shown(row, lessonHeaders, row.id ?? lesson.id)),
 ];
}

/** What is wrong with the store itself and with the references to it. */
export function findWordProblems(words, contents) {
 const problems = [];
 const ids = new Set();
 const readings = new Set();
 for (const { id, hanzi, pinyin } of words) {
  if (ids.has(id)) problems.push(`words.json lists "${id}" twice`);
  ids.add(id);
  if (id !== hanzi && !id.startsWith(`${hanzi} `)) {
   problems.push(`words.json: the id "${id}" must start with its written form ${hanzi}`);
  }
  if (!pinyin) problems.push(`words.json: ${id} has no pinyin`);
  const reading = `${hanzi} ${readingOf(pinyin)}`;
  if (readings.has(reading)) problems.push(`words.json has two copies of ${hanzi} ${pinyin}`);
  readings.add(reading);
 }
 for (const [file, content] of contents) {
  for (const { id, where } of wordReferences(content)) {
   if (!ids.has(id)) problems.push(`${file}: ${where} points at "${id}", which words.json lacks`);
  }
  for (const lesson of lessonsOf(content)) problems.push(...tableProblems(file, lesson));
 }
 return problems;
}

/** One word per line, so a change to a word is a change of one line. */
const serializeWords = (words) =>
 `[\n${words
  .toSorted((left, right) => (left.id < right.id ? -1 : 1))
  .map(({ traditional, ...word }) => {
   const { id, hanzi, ...rest } = word;
   return ` ${JSON.stringify({ id, hanzi, ...(traditional ? { traditional } : {}), ...rest })}`;
  })
  .join(",\n")}\n]\n`;

function main() {
 const read = (file) => JSON.parse(readFileSync(path.join(CONTENT_DIR, file), "utf8"));
 const files = [
  ...readdirSync(CONTENT_DIR),
  ...readdirSync(path.join(CONTENT_DIR, "courses")).map((file) => path.join("courses", file)),
 ].filter((file) => file.endsWith(".json") && file !== WORDS_FILE);
 const words = read(WORDS_FILE);
 const before = new Map(files.map((file) => [file, read(file)]));
 const contents = [];
 const stale = [];
 const store = createWordStore(structuredClone(words));
 for (const [file, content] of before) {
  const linked = structuredClone(content);
  if (Array.isArray(linked) || !linkContent(linked, store)) continue;
  contents.push([file, linked]);
  if (JSON.stringify(linked) !== JSON.stringify(content)) stale.push(file);
 }
 const linkedWords = [...store.byId.values()];
 const problems = findWordProblems(linkedWords, contents);
 for (const problem of problems) console.error(problem);
 if (problems.length > 0) process.exitCode = 1;
 if (process.argv.includes("--check")) {
  if (stale.length > 0) {
   console.error(`Words written inside ${stale.join(", ")}: run "npm run content:words".`);
   process.exitCode = 1;
  }
  if (!process.exitCode) {
   console.log(`content words: ${words.length} words, each written once`);
  }
  return;
 }
 if (problems.length > 0 || stale.length === 0) {
  if (problems.length === 0) console.log("content words: nothing to link");
  return;
 }
 for (const [file, content] of contents.filter(([name]) => stale.includes(name))) {
  writeFileSync(path.join(CONTENT_DIR, file), `${JSON.stringify(content, null, 1)}\n`);
 }
 writeFileSync(path.join(CONTENT_DIR, WORDS_FILE), serializeWords(linkedWords));
 execFileSync(
  "npx",
  ["oxfmt", ...[WORDS_FILE, ...stale].map((file) => path.join(CONTENT_DIR, file))],
  { stdio: "inherit" },
 );
 for (const { where, id, field, was, now } of store.differences) {
  console.log(`${where}: ${id} ${field} "${was}" is now "${now}"`);
 }
 for (const word of store.added) {
  console.log(`new word: ${word.id} ${word.pinyin} · ${word.hanviet || "no Hán-Việt"}`);
 }
 console.log(
  `content words: linked ${stale.length} files, ${store.added.length} new words, ${store.differences.length} values replaced by the store's`,
 );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
