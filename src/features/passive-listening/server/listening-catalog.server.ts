import "server-only";

import {
 buildTextbookHref,
 buildTextListeningParts,
 lessonDisplayTitle,
 splitTrailingTranslation,
 stripLeadingEmoji,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import { libraryTextbookCharacters } from "@/features/hanzihome/components/library/library-course-groups";
import { getTextbookLessonOnServer } from "@/features/hanzihome/static-json/course-textbooks.server";
import {
 getTextbookCatalogForBookKeys,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import { textbookLessonPath } from "@/features/hanzihome/static-json/textbook-lesson-client";

import {
 listeningBookKindSchema,
 listeningCoverSchema,
 listeningTrackKindSchema,
 type ListeningBook,
 type ListeningCover,
 type ListeningTrack,
 type ListeningTrackKind,
} from "../model/listening-track.schemas";
import { estimateReadingSec } from "../model/vocab-reading";

type TextbookSection = TextbookLesson["sections"][number];

type ListeningTextbook = {
 key: TextbookLesson["bookKey"];
 cover: ListeningCover;
 /** The Chinese title of a section that is not the main text of its lesson. */
 sectionTitle: (section: TextbookSection) => string;
};

const textbooks: readonly ListeningTextbook[] = [
 {
  key: "nhip-cau",
  cover: { glyph: "桥", tone: "accent" },
  // The first block is the heading "(一) 阅读课文 (Bài đọc hiểu)".
  sectionTitle: ({ blocks }) => blocks[1]?.text ?? "",
 },
 {
  key: "tm3",
  cover: { glyph: "商", tone: "warning" },
  sectionTitle: ({ blocks }) => stripLeadingEmoji(blocks[0]?.text ?? ""),
 },
 {
  key: "nghe-han-ngu-3",
  cover: { glyph: "听", tone: "info" },
  // "二、Nghe mở rộng (1) · 短文（一）待客 — Tiếp đãi khách" or "… · 对话 — 我心中的他（她）".
  sectionTitle: ({ title }) => /· (?:短文|对话)(?:（.）| — )(.+?)(?: — |$)/u.exec(title)?.[1] ?? "",
 },
];

/** The textbooks with words to listen to. A name that only says "Quyển 2 Thượng" needs its series. */
const vocabTextbooks: readonly { key: TextbookLesson["bookKey"]; series?: string }[] = [
 { key: "nhip-cau" },
 { key: "tm3" },
 { key: "doc-hieu" },
 { key: "khau-ngu" },
 { key: "hanyu-q2-shang", series: "Hán ngữ" },
 { key: "hanyu-q2-xia", series: "Hán ngữ" },
 { key: "hanyu-q3-shang", series: "Hán ngữ" },
 { key: "hanyu-q3-xia", series: "Hán ngữ" },
 { key: "boya-9e-advanced-1", series: "Boya" },
 { key: "boya-9e-advanced-2", series: "Boya" },
];

const { text, reading, extra, exercise, vocab } = listeningTrackKindSchema.enum;
const bookKinds = listeningBookKindSchema.enum;
/** Green for words, a colour that no textbook has for its recordings. */
const vocabTone = listeningCoverSchema.shape.tone.enum.success;

/** What a recording is, by the end of its file name: `l05-reading`. Other files are not listed. */
const kindByFilePart: Record<string, ListeningTrackKind> = {
 text,
 "main-text": text,
 reading,
 "ext-1": extra,
 "ext-2": extra,
 "short-abcd": exercise,
};

/** The first character that tells titles apart; many of them start with one like 我 or 一. */
function coverGlyph(title: string) {
 return /(?![我的他她们一个跟])\p{Script=Han}/u.exec(title)?.[0];
}

/** The Chinese title of a lesson; some textbooks only have a Vietnamese one. */
function lessonTitle(title: TextbookLesson["title"]) {
 return splitTrailingTranslation(lessonDisplayTitle(title)).source;
}

/** What a track shows of its title, and the picture that goes with it. */
function titleAndCover(title: string, bookCover: ListeningCover) {
 const cover = { ...bookCover, glyph: coverGlyph(title) ?? bookCover.glyph };
 return { title: title.replace(/"([^"]*)"/gu, "“$1”"), cover };
}

/** The page that shows the text of a recording, at its place where the text tab has one for it. */
function sectionHref(lesson: TextbookLesson, section: TextbookSection, kind: ListeningTrackKind) {
 // The text tab leaves these questions out; the whole lesson starts with them.
 if (kind === exercise) return buildTextbookHref(lesson.bookKey, lesson.number);
 const href = buildTextbookHref(lesson.bookKey, lesson.number, "text");
 return kind === extra ? `${href}#${section.id}` : href;
}

function recordingTracks(
 book: Pick<ListeningBook, "id" | "title" | "cover">,
 lesson: TextbookLesson,
 sectionTitle: ListeningTextbook["sectionTitle"],
): ListeningTrack[] {
 const tracks = lesson.sections.flatMap((section) => {
  const { src = "", durationSec = 0 } = section.audio ?? {};
  const [, id = "", part = ""] = /^\/audio\/(.+\/l\d+-(.+))\.mp3$/u.exec(src) ?? [];
  const kind = kindByFilePart[part];
  if (!kind || durationSec === 0) return [];
  // The questions about a text play the recording of that text again.
  if (section.category === "practice" && kind !== exercise) return [];

  return buildTextListeningParts(lesson.bookKey, section).map((target) => {
   const { cue } = target;
   const ownTitle = kind === reading || kind === extra ? sectionTitle(target) : "";
   return {
    ...titleAndCover(ownTitle || lessonTitle(lesson.title), book.cover),
    id: cue ? `${id}#${target.id}` : id,
    src,
    kind,
    bookId: book.id,
    bookTitle: book.title,
    lessonNumber: lesson.number,
    ...(cue && { startSec: cue.startSec }),
    durationSec: cue ? cue.endSec - cue.startSec : durationSec,
    href: sectionHref(lesson, section, kind),
   };
  });
 });
 return listeningTrackKindSchema.options.flatMap((kind) =>
  tracks.filter((track) => track.kind === kind),
 );
}

/** The words of a lesson, read out one after the other. */
function vocabTrack(
 book: Pick<ListeningBook, "id" | "title" | "cover">,
 { bookKey, number, title, vocab: words }: TextbookLesson,
): ListeningTrack {
 return {
  ...titleAndCover(lessonTitle(title), book.cover),
  id: `${bookKey}/l${String(number).padStart(2, "0")}-vocab`,
  src: textbookLessonPath(bookKey, number),
  kind: vocab,
  bookId: book.id,
  bookTitle: book.title,
  lessonNumber: number,
  durationSec: estimateReadingSec(words),
  wordCount: words.length,
  href: buildTextbookHref(bookKey, number, "vocab"),
 };
}

/** The tracks of a book, and which of them belong to which lesson. */
function tracksByLesson(
 lessons: readonly TextbookLesson[],
 lessonTracks: (lesson: TextbookLesson) => readonly ListeningTrack[],
): Pick<ListeningBook, "tracks" | "lessons"> {
 const entries = lessons.map((lesson) => ({ id: lesson.id, tracks: lessonTracks(lesson) }));
 return {
  tracks: entries.flatMap(({ tracks }) => tracks),
  lessons: entries.map(({ id, tracks }) => ({ id, trackIds: tracks.map((track) => track.id) })),
 };
}

/** The lessons of a textbook in their order, and the name of the book. */
function getTextbook(key: TextbookLesson["bookKey"]) {
 return getTextbookCatalogForBookKeys([key]).map(({ label, lessons }) => ({
  label,
  lessons: lessons.flatMap(({ number }) => getTextbookLessonOnServer(key, number) ?? []),
 }));
}

/**
 * Every recording of the textbooks and then the words of their lessons, book by book.
 * `vocabTitle` names a book of words, because in most places nothing else says what it is.
 */
export function getListeningBooks(vocabTitle: (bookTitle: string) => string): ListeningBook[] {
 const recordingBooks = textbooks.flatMap(({ key, cover, sectionTitle }) =>
  getTextbook(key).map(({ label, lessons }) => {
   const book = { id: key, kind: bookKinds.book, title: label, cover };
   return {
    ...book,
    ...tracksByLesson(lessons, (lesson) => recordingTracks(book, lesson, sectionTitle)),
   };
  }),
 );
 const vocabBooks = vocabTextbooks.flatMap(({ key, series }) =>
  getTextbook(key).map(({ label, lessons }): ListeningBook => {
   const shortTitle = series ? `${series} ${label.replace("Quyển ", "")}` : label;
   const book = {
    id: `tu-vung-${key}`,
    kind: bookKinds.vocab,
    title: vocabTitle(shortTitle),
    shortTitle,
    cover: { glyph: libraryTextbookCharacters[key], tone: vocabTone },
   };
   return { ...book, ...tracksByLesson(lessons, (lesson) => [vocabTrack(book, lesson)]) };
  }),
 );
 return [...recordingBooks, ...vocabBooks];
}
