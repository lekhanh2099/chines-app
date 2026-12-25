import "server-only";

import {
 buildTextbookHref,
 lessonDisplayTitle,
 splitTrailingTranslation,
 stripLeadingEmoji,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import {
 getTextbookCatalogForBookKeys,
 getTextbookLesson,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/business-chinese-static-content";

import {
 listeningTrackKindSchema,
 type ListeningBook,
 type ListeningCover,
 type ListeningTrack,
 type ListeningTrackKind,
} from "../model/listening-track.schemas";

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

const { text, reading, extra, exercise } = listeningTrackKindSchema.enum;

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

/** The page that shows the text of a recording, at its place where the text tab has one for it. */
function sectionHref(lesson: TextbookLesson, section: TextbookSection, kind: ListeningTrackKind) {
 // The text tab leaves these questions out; the whole lesson starts with them.
 if (kind === exercise) return buildTextbookHref(lesson.bookKey, lesson.number);
 const href = buildTextbookHref(lesson.bookKey, lesson.number, "text");
 return kind === extra ? `${href}#${section.id}` : href;
}

function lessonTracks(
 book: Pick<ListeningBook, "id" | "title" | "cover">,
 lesson: TextbookLesson,
 sectionTitle: ListeningTextbook["sectionTitle"],
): ListeningTrack[] {
 const lessonTitle = splitTrailingTranslation(lessonDisplayTitle(lesson.title)).source;
 const tracks = lesson.sections.flatMap((section) => {
  const { src = "", durationSec = 0 } = section.audio ?? {};
  const [, id = "", part = ""] = /^\/audio\/(.+\/l\d+-(.+))\.mp3$/u.exec(src) ?? [];
  const kind = kindByFilePart[part];
  if (!kind || durationSec === 0) return [];
  // The questions about a text play the recording of that text again.
  if (section.category === "practice" && kind !== exercise) return [];

  const ownTitle = kind === reading || kind === extra ? sectionTitle(section) : "";
  const title = (ownTitle || lessonTitle).replace(/"([^"]*)"/gu, "“$1”");
  return [
   {
    id,
    src,
    title,
    kind,
    bookId: book.id,
    bookTitle: book.title,
    lessonNumber: lesson.number,
    durationSec,
    cover: { ...book.cover, glyph: coverGlyph(title) ?? book.cover.glyph },
    href: sectionHref(lesson, section, kind),
   },
  ];
 });
 return listeningTrackKindSchema.options.flatMap((kind) =>
  tracks.filter((track) => track.kind === kind),
 );
}

/** Every recording of the bundled textbooks, in the order of their lessons. */
export function getListeningBooks(): ListeningBook[] {
 return textbooks.flatMap(({ key, cover, sectionTitle }) =>
  getTextbookCatalogForBookKeys([key]).map(({ label, lessons }) => {
   const book = { id: key, title: label, cover };
   const tracks = lessons.flatMap(({ number }) => {
    const lesson = getTextbookLesson(key, number);
    return lesson ? lessonTracks(book, lesson, sectionTitle) : [];
   });
   return { ...book, tracks };
  }),
 );
}
