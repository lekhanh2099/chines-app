/**
 * Normalizes the free-form part-of-speech labels found in lesson content
 * ("名", "Danh từ", "n.", "noun", "动、名", "Động từ / Danh từ" …) into one
 * display vocabulary: a Chinese abbreviation, a Vietnamese name and a colour
 * tone. Unrecognized segments that still name a real category keep their own
 * label in the neutral tone; placeholder labels ("Từ vựng") are dropped.
 */

import type { ComponentProps } from "react";

import type { Badge } from "@/components/ui/display/badge";
import type { Typography } from "@/components/ui/display/typography";

export type PartOfSpeechTone = {
 /** Typography tone for the "名 · DANH TỪ" label. */
 label: ComponentProps<typeof Typography>["tone"];
 /** Badge variant for pill presentations. */
 badge: ComponentProps<typeof Badge>["variant"];
};

// Semantic tokens: "accent" is the palette's blue primary, "info"/"purple" its teal accent.
const blue: PartOfSpeechTone = {
 label: "accent",
 badge: "accent",
};
const green: PartOfSpeechTone = {
 label: "success",
 badge: "success",
};
const amber: PartOfSpeechTone = {
 label: "warning",
 badge: "warning",
};
const purple: PartOfSpeechTone = {
 label: "purple",
 badge: "purple",
};
const teal: PartOfSpeechTone = {
 label: "info",
 badge: "info",
};
const neutral: PartOfSpeechTone = {
 label: "secondary",
 badge: "default",
};
const tones = { blue, green, amber, purple, teal, neutral };

export type PartOfSpeechTag = {
 key: string;
 cn: string;
 vi: string;
 tone: PartOfSpeechTone;
};

type PartOfSpeechFamily = PartOfSpeechTag & {
 /** Lowercased exact labels (Chinese abbreviations, English codes). */
 codes: readonly string[];
 /** Lowercased Vietnamese prefixes, matched against the start of a segment. */
 prefixes: readonly string[];
};

/** Order matters: more specific Vietnamese prefixes come first. */
const families: readonly PartOfSpeechFamily[] = [
 {
  key: "proper",
  cn: "专名",
  vi: "Tên riêng",
  tone: tones.neutral,
  codes: ["专名", "专", "proper_noun", "proper noun", "pn."],
  prefixes: ["danh từ riêng", "tên riêng"],
 },
 {
  key: "noun",
  cn: "名",
  vi: "Danh từ",
  tone: tones.blue,
  codes: ["名", "名词", "n", "n.", "noun"],
  prefixes: ["danh từ", "cụm danh từ"],
 },
 {
  key: "verb",
  cn: "动",
  vi: "Động từ",
  tone: tones.green,
  codes: ["动", "动词", "v", "v.", "verb", "vo.", "vc."],
  prefixes: ["động từ", "cụm động"],
 },
 {
  key: "adjective",
  cn: "形",
  vi: "Tính từ",
  tone: tones.amber,
  codes: ["形", "形容词", "adj", "adj.", "a.", "adjective"],
  prefixes: ["tính từ", "hình dung từ", "cụm tính từ"],
 },
 {
  key: "adverb",
  cn: "副",
  vi: "Phó từ",
  tone: tones.purple,
  codes: ["副", "副词", "adv", "adv.", "adverb"],
  prefixes: ["phó từ", "cụm phó từ"],
 },
 {
  key: "measure",
  cn: "量",
  vi: "Lượng từ",
  tone: tones.purple,
  codes: ["量", "量词", "m.", "mw.", "m.w.", "measure word", "classifier"],
  prefixes: ["lượng từ"],
 },
 {
  key: "pronoun",
  cn: "代",
  vi: "Đại từ",
  tone: tones.purple,
  codes: ["代", "代词", "pron.", "pron", "pronoun"],
  prefixes: ["đại từ"],
 },
 {
  key: "numeral",
  cn: "数",
  vi: "Số từ",
  tone: tones.purple,
  codes: ["数", "数词", "num.", "numeral"],
  prefixes: ["số từ"],
 },
 {
  key: "idiom",
  cn: "成",
  vi: "Thành ngữ",
  tone: tones.teal,
  codes: ["成", "成语", "idiom", "idiom.", "i.e."],
  prefixes: ["thành ngữ", "tục ngữ", "quán ngữ"],
 },
 {
  key: "conjunction",
  cn: "连",
  vi: "Liên từ",
  tone: tones.neutral,
  codes: ["连", "连词", "conj.", "conj", "conjunction"],
  prefixes: ["liên từ", "từ nối"],
 },
 {
  key: "preposition",
  cn: "介",
  vi: "Giới từ",
  tone: tones.neutral,
  codes: ["介", "介词", "prep.", "prep", "preposition"],
  prefixes: ["giới từ"],
 },
 {
  key: "particle",
  cn: "助",
  vi: "Trợ từ",
  tone: tones.neutral,
  codes: ["助", "助词", "part.", "particle"],
  prefixes: ["trợ từ"],
 },
 {
  key: "interjection",
  cn: "叹",
  vi: "Thán từ",
  tone: tones.neutral,
  codes: ["叹", "叹词", "interj.", "interjection"],
  prefixes: ["thán từ"],
 },
 {
  key: "onomatopoeia",
  cn: "拟声",
  vi: "Từ tượng thanh",
  tone: tones.neutral,
  codes: ["拟声", "拟声词", "onom."],
  prefixes: ["từ tượng thanh"],
 },
];

/** Labels that carry no part-of-speech information. */
const placeholderLabels = new Set(["từ vựng", "từ loại", "từ theo ngữ cảnh", "vocabulary"]);

/** Segments that only qualify a neighbouring category ("Yếu tố cấu tạo từ"). */
const qualifierPrefixes = ["yếu tố", "bổ ngữ", "định ngữ", "kết cấu", "cách xưng hô"];

function familyForSegment(segment: string) {
 return (
  families.find((family) => family.codes.includes(segment)) ??
  families.find((family) => family.prefixes.some((prefix) => segment.startsWith(prefix)))
 );
}

function capitalize(text: string) {
 return text.charAt(0).toLocaleUpperCase("vi") + text.slice(1);
}

/** Parses one or more raw part-of-speech labels into ordered, de-duplicated display tags. */
export function parsePartOfSpeech(...rawLabels: ReadonlyArray<string | undefined>) {
 const tags: PartOfSpeechTag[] = [];
 const seen = new Set<string>();
 let fallback: PartOfSpeechTag | undefined;

 for (const raw of rawLabels) {
  if (!raw) continue;
  const segments = raw
   .replace(/【[^】]*】|\[[^\]]*\]|\([^)]*\)/g, " ")
   .split(/[/、,，;；|]+/)
   .map((segment) => segment.trim().replace(/\s+/g, " "))
   .filter(Boolean);

  for (const segment of segments) {
   const normalized = segment.toLocaleLowerCase("vi");
   const family = familyForSegment(normalized);
   if (family) {
    if (seen.has(family.key)) continue;
    seen.add(family.key);
    tags.push({ key: family.key, cn: family.cn, vi: family.vi, tone: family.tone });
    continue;
   }
   if (
    !fallback &&
    !placeholderLabels.has(normalized) &&
    !qualifierPrefixes.some((prefix) => normalized.startsWith(prefix))
   ) {
    fallback = { key: `other:${normalized}`, cn: "", vi: capitalize(segment), tone: tones.neutral };
   }
  }
 }

 if (tags.length === 0 && fallback) tags.push(fallback);
 return tags;
}

/**
 * Only the standard word classes (名, 动, 形 …), without free-form labels such as "Cốt lõi IT"
 * that some sources keep in the part-of-speech field.
 */
export function parseWordClasses(...rawLabels: ReadonlyArray<string | undefined>) {
 return parsePartOfSpeech(...rawLabels).filter((tag) => tag.cn !== "");
}

/** The Vietnamese word-class names read aloud before a meaning, e.g. "Động từ, Danh từ". */
export function spokenPartOfSpeech(...rawLabels: ReadonlyArray<string | undefined>) {
 return parseWordClasses(...rawLabels)
  .map((tag) => tag.vi)
  .join(", ");
}
