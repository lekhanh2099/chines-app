import { containsHanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 courseBookKeySchema,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import type {
 ReaderDocumentModel,
 ReaderSegment,
} from "@/features/reader/model/reader-document.types";

const chineseSpeechSegmentPattern =
 /[\p{Script=Han}\p{Number}%％，。！？；：、“”‘’（）《》〈〉…—\s]+/gu;

/** The address of a book. It opens the lesson that the learner studied last. */
export function buildTextbookPath(book: TextbookLesson["bookKey"]) {
 if (courseBookKeySchema.safeParse(book).success) return `/textbooks/${book}`;
 if (book === "nhip-cau") return "/hsk/nhip-cau-han-ngu";
 if (book === "doc-hieu") return "/hsk/doc-hieu";
 if (book === "khau-ngu") return "/hsk/khau-ngu-tc1";
 if (book === "nghe-han-ngu-3") return "/skills/nghe-han-ngu-3";
 return "/hsk/han-thuong-mai";
}

/** The address of a lesson, which shows all of its content unless it names a tab. */
export function buildTextbookHref(
 book: TextbookLesson["bookKey"],
 lessonNumber: number,
 tab = "all",
) {
 const path = `${buildTextbookPath(book)}/${lessonNumber}`;
 return tab === "all" ? path : `${path}?tab=${encodeURIComponent(tab)}`;
}

export function stripLeadingEmoji(value: string) {
 return value.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "").trim();
}

export function lessonDisplayTitle(value: string) {
 return value.replace(/^BÀI\s+\d+\s*:\s*/iu, "").trim();
}

/** Splits off the translation in the parenthesis that ends a text; it can have parentheses inside. */
export function splitTrailingTranslation(value: string) {
 const [, sourceText = "", translationText = ""] =
  /^([\s\S]+?) \(((?:[^()]|\([^()]*\))*)\)$/u.exec(value) ?? [];
 const source = sourceText.trim();
 const translation = translationText.trim();
 if (
  !containsHanziText(source) ||
  containsHanziText(translation) ||
  !/[A-Za-zÀ-ỹ]/u.test(translation)
 ) {
  return { source: value.trim(), translation: "" };
 }

 return { source, translation };
}

export function splitDialogueTurn(value: string) {
 const fullWidthColonIndex = value.indexOf("：");
 const asciiColonIndex = value.indexOf(":");
 const separatorIndex =
  fullWidthColonIndex >= 0 && asciiColonIndex >= 0
   ? Math.min(fullWidthColonIndex, asciiColonIndex)
   : Math.max(fullWidthColonIndex, asciiColonIndex);
 if (separatorIndex <= 0 || separatorIndex > 24) {
  return { speaker: "", content: value.trim() };
 }

 const speaker = value.slice(0, separatorIndex).trim();
 const content = value.slice(separatorIndex + 1).trim();
 // A narration clause such as "他笑了笑，说：“……”" is not a speaker label.
 if (!content || /[。！？；，,、“”"]/u.test(speaker)) {
  return { speaker: "", content: value.trim() };
 }

 return { speaker, content };
}

export function getChineseSpeechSegments(value: string) {
 const { source } = splitTrailingTranslation(value);
 const withoutOutlineNumber = source.replace(/^\s*\([一二三四五六七八九十]+\)\s*/u, "");
 return (withoutOutlineNumber.match(chineseSpeechSegmentPattern) ?? [])
  .map((segment) => segment.replace(/…+/gu, "").trim())
  .filter((segment) => containsHanziText(segment));
}

export function buildBusinessChineseReaderDocument(
 lesson: TextbookLesson,
 activeView: string,
): ReaderDocumentModel {
 const segments: ReaderSegment[] = [];
 const sections: ReaderDocumentModel["sections"][number][] = [];
 const lessonTitle = splitTrailingTranslation(lessonDisplayTitle(lesson.title));
 const translationIndex = lesson.sections.findIndex((section) =>
  section.title.includes("DỊCH BÀI KHÓA"),
 );
 const translatedSection = lesson.sections[translationIndex];
 const sourceSection = translationIndex > 0 ? lesson.sections[translationIndex - 1] : undefined;

 for (const section of lesson.sections) {
  if (
   section.title.includes("DỊCH BÀI KHÓA") ||
   section.blocks.length === 0 ||
   (activeView !== "all" && section.category !== activeView)
  ) {
   continue;
  }

  const segmentIds: string[] = [];
  for (const block of section.blocks) {
   if (
    block.type === "subheading" &&
    segments.length === 0 &&
    block.text === lessonTitle.source &&
    (!block.translation || block.translation === lessonTitle.translation)
   ) {
    continue;
   }
   if (block.type === "table") {
    const headers = block.rows[0] ?? [];
    const pinyinColumnIndex = headers.findIndex((header) => /pinyin/iu.test(header));
    const hanziColumnIndex = headers.findIndex((header) =>
     /tiếng trung|giản thể|hán tự|từ vựng|^từ$/iu.test(header),
    );
    block.rows.slice(1).forEach((row, rowIndex) => {
     row.forEach((cell, cellIndex) => {
      if (cellIndex === pinyinColumnIndex) return;
      const speechSegments = getChineseSpeechSegments(cell);
      if (speechSegments.length === 0) return;
      const id = `${block.id}:row:${rowIndex}:cell:${cellIndex}`;
      const speechText = speechSegments.join(" ");
      segmentIds.push(id);
      segments.push({
       id,
       kind: "sentence",
       sectionId: section.id,
       zh: speechText,
       pinyin:
        cellIndex === hanziColumnIndex && pinyinColumnIndex >= 0
         ? row[pinyinColumnIndex]
         : undefined,
       speechText,
      });
     });
    });
    continue;
   }

   const blockText =
    section.category === "practice" && block.text.includes("→")
     ? block.text.slice(0, block.text.indexOf("→")).trim()
     : block.text;
   const inlineText = splitTrailingTranslation(blockText);
   const sourceTurn =
    block.translation !== undefined
     ? { speaker: block.speaker ?? "", content: block.text }
     : splitDialogueTurn(inlineText.source);
   const translatedBlock =
    section.id === sourceSection?.id
     ? translatedSection?.blocks[section.blocks.indexOf(block)]
     : undefined;
   const translationTurn =
    block.translation !== undefined
     ? { speaker: "", content: block.translation }
     : splitDialogueTurn(translatedBlock?.text || inlineText.translation);
   const sourceText = sourceTurn.content;
   const speechSegments = getChineseSpeechSegments(sourceText);
   if (speechSegments.length === 0) continue;
   const id =
    section.category === "practice" && block.text.includes("→") ? `${block.id}:prompt` : block.id;
   const speechText = block.translation !== undefined ? sourceText : speechSegments.join(" ");
   segmentIds.push(id);
   segments.push({
    id,
    kind:
     block.type === "subheading" ? "heading" : sourceTurn.speaker ? "dialogue-turn" : "paragraph",
    sectionId: section.id,
    zh: section.category === "text" ? sourceText : speechText,
    vi: translationTurn.content || undefined,
    speaker: sourceTurn.speaker ? { label: sourceTurn.speaker } : undefined,
    speechText,
   });
  }

  if (segmentIds.length > 0) {
   sections.push({
    id: section.id,
    title: stripLeadingEmoji(section.title),
    segmentIds,
   });
  }
 }

 return {
  id: `${lesson.id}:${activeView}`,
  language: "zh-CN",
  source: {
   kind: "lesson",
   sourceId: lesson.id,
   href: buildTextbookHref(lesson.bookKey, lesson.number),
   label: lesson.title,
  },
  title: lessonTitle.source,
  titleVi: lessonTitle.translation,
  sections,
  segments,
  metadata: [],
  capabilities: ["pinyin", "translation"],
 };
}
