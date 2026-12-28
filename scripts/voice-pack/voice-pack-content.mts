// The vocabulary texts the voice pack voices, read from the static lesson content.
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

import { spokenPartOfSpeech } from "../../src/features/hanzihome/utils/part-of-speech.ts";
import {
 cleanMandarinSpeechText,
 cleanVietnameseSpeechText,
} from "../../src/lib/speech/speech-text-clean.ts";
import { voicePackClipId } from "../../src/lib/speech/voice-pack-key.ts";
import { fillContentWords } from "../content-words.mjs";

/** One clip: `label` names its file (pinyin for Chinese, the text itself for Vietnamese). */
export type VoicePackText = {
 language: string;
 id: string;
 text: string;
 label: string;
 source: string;
};

const contentDir = join(process.cwd(), "src/features/hanzihome/static-json");

export function contentFiles(stems: readonly string[] = []): string[] {
 const files = [
  ...readdirSync(contentDir)
   .filter((name) => name.endsWith(".json"))
   .map((name) => join(contentDir, name)),
  ...readdirSync(join(contentDir, "courses"))
   .filter((name) => name.endsWith(".json"))
   .map((name) => join(contentDir, "courses", name)),
 ];
 if (!stems.length) return files;
 return stems.map((stem) => {
  const file = files.find((candidate) => basename(candidate, ".json") === stem);
  if (!file) throw new Error(`no content file ${stem}.json`);
  return file;
 });
}

/** Every clip text of the given content files, first occurrence wins. */
export function voicePackTexts(files: readonly string[]): VoicePackText[] {
 const texts: VoicePackText[] = [];
 const seen = new Set<string>();
 const add = (language: string, text: string, label: string, source: string) => {
  if (!text) return;
  const id = voicePackClipId(language, text);
  if (seen.has(id)) return;
  seen.add(id);
  texts.push({ language, id, text, label, source });
 };
 const walk = (node: object, source: string) => {
  if (Array.isArray(node)) {
   for (const child of node) if (child && typeof child === "object") walk(child, source);
   return;
  }
  const record = new Map(Object.entries(node));
  // The pack voices what a lesson teaches; words listed inside its texts are voiced on demand.
  if (record.get("type") === "table") return;
  const hanzi = record.get("hanzi");
  const pinyin = record.get("pinyin");
  const meaning = record.get("meaning") ?? record.get("vi");
  if (typeof hanzi === "string" && typeof meaning === "string" && typeof pinyin === "string") {
   add("zh", cleanMandarinSpeechText(hanzi), pinyin || hanzi, source);
   const vi = cleanVietnameseSpeechText(meaning);
   add("vi", vi, vi, source);
   // Dictation reads the part of speech before the meaning, as its own clip.
   const pos = record.get("pos");
   if (typeof pos === "string") {
    const spoken = cleanVietnameseSpeechText(spokenPartOfSpeech(pos));
    add("vi", spoken, spoken, source);
   }
  }
  for (const child of record.values()) if (child && typeof child === "object") walk(child, source);
 };
 const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8"));
 // The lessons name their words by id; the pack voices the words themselves.
 const words = readJson(join(contentDir, "words.json"));
 for (const file of files) walk(fillContentWords(readJson(file), words), basename(file, ".json"));
 return texts;
}
