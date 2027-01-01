import { containsHanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 getActiveCharacterIndex,
 spokenCharacters,
} from "@/features/hanzihome/components/lesson-overview/progressive-study-text-utils";
import { wordTableColumns } from "@/features/hanzihome/static-json/lesson-words";
import {
 courseBookKeySchema,
 type TextbookLesson,
} from "@/features/hanzihome/static-json/textbook-catalog";
import type {
 ReaderDocumentModel,
 ReaderSegment,
} from "@/features/reader/model/reader-document.types";
import type { ReaderContentState, ReaderState } from "@/features/reader/model/reader.schemas";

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

type TextListeningPart = TextbookLesson["sections"][number] & {
 cue?: TextbookLesson["sections"][number]["blocks"][number]["audioCue"];
};

/** Menu targets only. Reader segments and saved annotations keep the original section id. */
export function buildTextListeningParts(
 bookKey: TextbookLesson["bookKey"],
 section: TextbookLesson["sections"][number],
): TextListeningPart[] {
 if (bookKey !== "nhip-cau" || section.category !== "text" || !section.title.includes("副课文")) {
  return [section];
 }
 const parts: TextListeningPart[] = [];
 for (const block of section.blocks) {
  const current = parts.at(-1);
  if (!current || (block.type === "subheading" && current.blocks.at(-1)?.type !== "subheading")) {
   parts.push({ ...section, id: block.id, title: block.text, blocks: [block] });
  } else {
   // Lesson 8 has two numbered readings immediately under the reading heading.
   if (block.type === "subheading") current.title = block.text;
   current.blocks.push(block);
  }
 }
 if (parts.length < 2) return [section];
 if (section.audio) {
  const { src } = section.audio;
  for (const part of parts) {
   const first = part.blocks[0]?.sentenceAudioCues?.[0];
   const last = part.blocks.at(-1)?.sentenceAudioCues?.at(-1);
   if (first?.src !== src || last?.src !== src || first.startSec >= last.endSec) return [section];
   part.cue = { src, startSec: first.startSec, endSec: last.endSec };
  }
 }
 return parts;
}

/** Locate each sentence in its rendered paragraph, in order even when a sentence repeats. */
export function buildRecordingPosition(
 section: TextbookLesson["sections"][number],
 segments: ReaderContentState["segmentsById"],
) {
 const sentences = section.blocks.flatMap((block) => {
  const segment = segments[block.id];
  if (!segment || segment.sectionId !== section.id) return [];
  let from = 0;
  return (block.sentenceAudioCues ?? []).flatMap(({ src, label, startSec, endSec }) => {
   if (src !== section.audio?.src || !label || endSec <= startSec) return [];
   const offset = segment.zh.indexOf(label, from);
   if (offset < 0) return [];
   from = offset + label.length;
   return [{ segmentId: segment.id, offset, label, startSec, endSec }];
  });
 });

 let previousLabel = "";
 let characters: Intl.SegmentData[] = [];
 return (
  seconds: number,
 ): {
  segmentId: ReaderState["playback"]["segmentId"];
  startOffset: ReaderState["playback"]["startOffset"];
  nextSec: number;
 } => {
  const sentence = sentences.find(({ endSec }) => seconds < endSec);
  if (!sentence || seconds < sentence.startSec) {
   return { segmentId: null, startOffset: 0, nextSec: sentence?.startSec ?? seconds };
  }
  const { segmentId, offset, label, startSec, endSec } = sentence;
  if (label !== previousLabel) {
   previousLabel = label;
   characters = spokenCharacters(label);
  }
  const count = characters.length;
  const index = getActiveCharacterIndex(
   count,
   0,
   count,
   (seconds - startSec) / (endSec - startSec),
  );
  const character = characters[index];
  if (!character) return { segmentId: null, startOffset: 0, nextSec: endSec };
  return {
   segmentId,
   startOffset: offset + character.index,
   nextSec: startSec + ((index + 1) * (endSec - startSec)) / count,
  };
 };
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
    const { hanzi: hanziColumnIndex, pinyin: pinyinColumnIndex } = wordTableColumns(headers);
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
