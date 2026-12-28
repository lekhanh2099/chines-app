// Learners' answers, notes and progress are stored in the database and point at lesson content by
// id only. Content ids are mostly positional, so inserting one line and renumbering the rest would
// silently attach every saved answer to a different question.
//
// This check compares the content files with the ones on `main` (what learners' records point at)
// and fails when an id disappeared or now shows another text. New ids and corrections pass.
//
// Run: npm run content:check
// A deliberate break is listed in content-id-exceptions.json with its reason.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { fillContentWords } from "./content-words.mjs";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const CONTENT_FILES = ":(glob)src/features/**/*.json";
const WORDS_FILE = "src/features/hanzihome/static-json/words.json";
const EXCEPTIONS_FILE = "scripts/content-id-exceptions.json";
/** A correction keeps at least this share of the old text; below it the id shows another item. */
const CORRECTION_SHARE = 0.5;
const TECHNICAL_FIELD =
 /^(?:id|slug|type|kind|category|source|sourceFile|src|voice|level)$|(?:_id|Id|_key|Key|_at|_type|_status|_file)$/;

/** Chinese characters, and whole words of every other script. */
const tokensOf = (text) =>
 text
  .normalize("NFKC")
  .toLowerCase()
  .match(/\p{Script=Han}|[[\p{L}\p{M}]--\p{Script=Han}]+|\p{N}+/gv) ?? [];
const isHanzi = (token) => /^\p{Script=Han}$/u.test(token);

/** The words shown for one item, without the items nested inside it that have their own id. */
function ownText(item) {
 const parts = [];
 const visit = (value) => {
  if (typeof value === "string") parts.push(value);
  else if (Array.isArray(value)) value.forEach(visit);
  else if (value && typeof value === "object" && typeof value.id !== "string") {
   for (const [field, child] of Object.entries(value)) {
    if (!TECHNICAL_FIELD.test(field)) visit(child);
   }
  }
 };
 const { id: _id, ...fields } = item;
 visit(fields);
 return parts.join(" ");
}

/** Every id in a content file with the texts it shows; one id may be used by several records. */
export function contentTexts(content, texts = new Map()) {
 if (Array.isArray(content)) {
  for (const child of content) contentTexts(child, texts);
 } else if (content && typeof content === "object") {
  if (typeof content.id === "string") {
   texts.set(content.id, [...(texts.get(content.id) ?? []), ownText(content)]);
  }
  for (const child of Object.values(content)) contentTexts(child, texts);
 }
 return texts;
}

/** How much of the old text is still there. */
function keptShare(before, after) {
 // Chinese identifies an item; the translation and notes around it may be rewritten freely.
 const byHanzi = before.filter(isHanzi).length >= 2;
 const [oldTokens, newTokens] = byHanzi
  ? [before.filter(isHanzi), after.filter(isHanzi)]
  : [before, after];
 // Two long texts share many single characters by chance, so long texts are compared in pairs.
 const piecesOf = (tokens) =>
  oldTokens.length < 12
   ? tokens
   : tokens.slice(1).map((token, index) => `${tokens[index]} ${token}`);
 const available = new Map();
 for (const piece of piecesOf(newTokens)) available.set(piece, (available.get(piece) ?? 0) + 1);
 const wanted = piecesOf(oldTokens);
 const kept = wanted.filter((piece) => {
  const left = available.get(piece) ?? 0;
  available.set(piece, left - 1);
  return left > 0;
 });
 return kept.length / wanted.length;
}

function isAccepted(id, exceptions) {
 return exceptions.some((exception) =>
  exception.id.endsWith("*") ? id.startsWith(exception.id.slice(0, -1)) : id === exception.id,
 );
}

/** Ids that learners' records can no longer trust, with the old and the new text. */
export function findBrokenIds(before, after, exceptions = []) {
 const wordsOf = (text) => tokensOf(text).join(" ");
 const idsByNewText = new Map();
 for (const [id, texts] of after) {
  for (const words of texts.map(wordsOf)) {
   idsByNewText.set(words, [...(idsByNewText.get(words) ?? []), id]);
  }
 }
 /** The other id that shows this text now and did not before: the sign of renumbered content. */
 const movedTo = (id, words) =>
  (idsByNewText.get(words) ?? []).find(
   (candidate) => candidate !== id && !(before.get(candidate) ?? []).map(wordsOf).includes(words),
  );

 const broken = [];
 for (const [id, oldTexts] of before) {
  if (isAccepted(id, exceptions)) continue;
  const newTexts = after.get(id);
  if (!newTexts) {
   broken.push({ id, was: oldTexts[0], now: null });
   continue;
  }
  const newWords = newTexts.map(wordsOf);
  for (const was of oldTexts) {
   const words = wordsOf(was);
   if (words.length < 2 || newWords.includes(words)) continue;
   const target = movedTo(id, words);
   const isCorrection = newTexts.some(
    (text) => keptShare(tokensOf(was), tokensOf(text)) >= CORRECTION_SHARE,
   );
   if (isCorrection && !target) continue;
   broken.push({ id, was, now: newTexts[0], ...(target ? { movedTo: target } : {}) });
   break;
  }
 }
 return broken;
}

/** Exceptions already on the base belong to an earlier change and must not hide a new break. */
export function newExceptions(current, base) {
 const known = new Set(base.map((exception) => JSON.stringify(exception)));
 for (const exception of current) {
  if (typeof exception.id !== "string" || !exception.id || !exception.reason?.trim()) {
   throw new Error(`${EXCEPTIONS_FILE}: every entry needs an "id" and a "reason".`);
  }
 }
 return current.filter((exception) => !known.has(JSON.stringify(exception)));
}

const git = (...args) =>
 execFileSync("git", args, {
  cwd: REPO_ROOT,
  encoding: "utf8",
  maxBuffer: 1024 * 1024 * 1024,
  stdio: ["ignore", "pipe", "pipe"],
 });

function resolveBase() {
 const requested = process.env.CONTENT_BASE_REF;
 try {
  return requested
   ? git("rev-parse", "--verify", `${requested}^{commit}`).trim()
   : git("merge-base", "HEAD", "origin/main").trim();
 } catch {
  throw new Error(
   requested
    ? `CONTENT_BASE_REF=${requested} is not a commit in this checkout.`
    : 'Cannot find the content on main to compare with: run "git fetch origin main".',
  );
 }
}

function readBaseJson(base, file, missing) {
 const exists = git("ls-tree", "--name-only", base, "--", file).trim() !== "";
 return exists ? JSON.parse(git("show", `${base}:${file}`)) : missing;
}

function readCurrentJson(file, missing) {
 const target = path.join(REPO_ROOT, file);
 return existsSync(target) ? JSON.parse(readFileSync(target, "utf8")) : missing;
}

/** Lessons name their words by id: a content file as learners see it, with the words written in. */
const shownContent = (content, words) =>
 content && words ? fillContentWords(content, words) : content;

function checkContentIds() {
 const base = resolveBase();
 const listFiles = (...args) => git(...args, "-z", "--", CONTENT_FILES).split("\0");
 const added = listFiles("ls-files", "--others", "--exclude-standard");
 const edited = [...listFiles("diff", "--name-only", "--no-renames", base), ...added];
 // A corrected word shows in every lesson that names it.
 const changed = (
  edited.includes(WORDS_FILE) ? [...edited, ...listFiles("ls-files")] : edited
 ).filter((file, index, files) => file && files.indexOf(file) === index);
 const baseWords = readBaseJson(base, WORDS_FILE, null);
 const words = readCurrentJson(WORDS_FILE, null);
 const before = new Map();
 const after = new Map();
 for (const file of changed) {
  contentTexts(shownContent(readBaseJson(base, file, null), baseWords), before);
  contentTexts(shownContent(readCurrentJson(file, null), words), after);
 }
 const exceptions = newExceptions(
  readCurrentJson(EXCEPTIONS_FILE, []),
  readBaseJson(base, EXCEPTIONS_FILE, []),
 );
 const broken = findBrokenIds(before, after, exceptions);
 if (broken.length === 0) {
  console.log(
   `content ids: ${before.size} ids in ${changed.length} changed files still show the same content as ${base.slice(0, 7)}`,
  );
  return;
 }
 const excerpt = (text) => text.replace(/\s+/g, " ").trim().slice(0, 80);
 for (const item of broken.slice(0, 30)) {
  console.error(`${item.id}\n  was: ${excerpt(item.was)}`);
  console.error(item.now === null ? "  now: removed" : `  now: ${excerpt(item.now)}`);
  if (item.movedTo) console.error(`  the old text moved to ${item.movedTo}`);
 }
 if (broken.length > 30) console.error(`… and ${broken.length - 30} more`);
 console.error(
  [
   "",
   `${broken.length} content ids no longer show the content that saved answers and notes belong to.`,
   "Keep every existing id on its own text and give only new lines a new id.",
   `If the break is intended, add {"id", "reason"} to ${EXCEPTIONS_FILE} ("prefix*" covers a group).`,
  ].join("\n"),
 );
 process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) checkContentIds();
