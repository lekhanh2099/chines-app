import { containsHanziText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 splitDialogueTurn,
 splitTrailingTranslation,
 stripLeadingEmoji,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";

export type TextbookDictationTextSection = {
 id: string;
 label: string;
 entries: Array<{ id: string; zh: string; vi: string }>;
};

export function splitChineseSentences(text: string): string[] {
 const sentences: string[] = [];
 let current = "";
 for (const char of text) {
  current += char;
  if (char === "。" || char === "！" || char === "？" || char === "\n") {
   const trimmed = current.trim();
   if (trimmed) sentences.push(trimmed);
   current = "";
  }
 }
 const remaining = current.trim();
 if (remaining) sentences.push(remaining);
 return sentences.length > 0 ? sentences : [text.trim()];
}

/** Extracts sentence-level Mandarin dictation texts from a textbook lesson without pinyin-pro. */
export function extractTextbookDictationSections(
 lesson: TextbookLesson | null | undefined,
): TextbookDictationTextSection[] {
 if (!lesson) return [];
 const sources: TextbookDictationTextSection[] = [];

 const pairedTranslations = new Map<string, string>();
 const translationIndex = lesson.sections.findIndex((s) => s.title.includes("DỊCH BÀI KHÓA"));
 const sourceSection = translationIndex > 0 ? lesson.sections[translationIndex - 1] : undefined;
 const translationSection = translationIndex >= 0 ? lesson.sections[translationIndex] : undefined;
 if (sourceSection && translationSection) {
  sourceSection.blocks.forEach((block, index) => {
   const trans = translationSection.blocks[index];
   if (trans?.text) pairedTranslations.set(block.id, trans.text);
  });
 }

 for (const section of lesson.sections) {
  if (section.title.includes("DỊCH BÀI KHÓA")) continue;
  if (section.category !== "text") continue;
  const label = stripLeadingEmoji(section.title) || section.title || "Bài khóa";
  const entries: Array<{ id: string; zh: string; vi: string }> = [];

  for (const block of section.blocks) {
   if (block.type === "table") continue;
   const blockText = block.text?.trim() ?? "";
   if (!blockText) continue;

   let rawZh = blockText;
   let rawVi = "";

   if (block.translation !== undefined) {
    rawVi = block.translation.trim();
   } else {
    rawVi = (pairedTranslations.get(block.id) ?? "").trim();
    if (!rawVi) {
     const inline = splitTrailingTranslation(blockText);
     if (inline.translation) {
      rawZh = inline.source;
      rawVi = inline.translation;
     }
    }
   }

   const zhTurn =
    block.translation !== undefined
     ? { speaker: block.speaker ?? "", content: rawZh }
     : splitDialogueTurn(rawZh);
   const cleanZh = stripLeadingEmoji(zhTurn.content || rawZh).trim();
   if (!cleanZh || !containsHanziText(cleanZh)) continue;

   const viTurn = splitDialogueTurn(rawVi);
   const cleanVi = (viTurn.content || rawVi).trim();

   const sentences = splitChineseSentences(cleanZh);
   if (sentences.length <= 1) {
    entries.push({
     id: block.id,
     zh: cleanZh,
     vi: cleanVi,
    });
   } else {
    for (const [index, sentence] of sentences.entries()) {
     const trimmed = sentence.trim();
     if (!trimmed) continue;
     entries.push({
      id: `${block.id}:sentence-${index + 1}`,
      zh: trimmed,
      vi: index === 0 ? cleanVi : "",
     });
    }
   }
  }

  if (entries.length > 0) {
   sources.push({
    id: section.id,
    label,
    entries,
   });
  }
 }

 return sources;
}
