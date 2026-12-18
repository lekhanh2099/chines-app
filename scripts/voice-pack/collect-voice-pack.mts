// Lists the vocabulary clips the voice pack still lacks, as a TSV for generate-voice-pack.py.
// Usage: node scripts/voice-pack/collect-voice-pack.mts <out.tsv> [source-file-stem ...]
// With stems (e.g. business-chinese hanyu-q3-xia), only those files, in that order; otherwise all of them.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

import {
 cleanMandarinSpeechText,
 cleanVietnameseSpeechText,
} from "../../src/lib/speech/speech-text-clean.ts";
import { voicePackClipId } from "../../src/lib/speech/voice-pack-key.ts";

const root = process.cwd();
const contentDir = join(root, "src/features/hanzihome/static-json");
const packDir = join(root, "public/audio/voice-pack");
const [outPath, ...stems] = process.argv.slice(2);
if (!outPath) throw new Error("usage: collect-voice-pack.mts <out.tsv> [source ...]");

const files = [
 ...readdirSync(contentDir)
  .filter((name) => name.endsWith(".json"))
  .map((name) => join(contentDir, name)),
 ...readdirSync(join(contentDir, "courses"))
  .filter((name) => name.endsWith(".json"))
  .map((name) => join(contentDir, "courses", name)),
];
const stemOf = (file: string) => basename(file, ".json");
const selected = stems.length
 ? stems.map((stem) => {
    const file = files.find((candidate) => stemOf(candidate) === stem);
    if (!file) throw new Error(`no content file ${stem}.json`);
    return file;
   })
 : files;

type Row = { language: string; id: string; text: string; source: string };
const rows: Row[] = [];
const seen = new Set<string>();

function add(language: string, text: string, source: string) {
 if (!text) return;
 const id = voicePackClipId(language, text);
 if (seen.has(id)) return;
 seen.add(id);
 if (existsSync(join(packDir, language, `${id}.mp3`))) return;
 rows.push({ language, id, text, source });
}

function walk(node: object, source: string) {
 if (Array.isArray(node)) {
  for (const child of node) if (child && typeof child === "object") walk(child, source);
  return;
 }
 const record = new Map(Object.entries(node));
 const hanzi = record.get("hanzi");
 const meaning = record.get("meaning") ?? record.get("vi");
 if (
  typeof hanzi === "string" &&
  typeof meaning === "string" &&
  typeof record.get("pinyin") === "string"
 ) {
  add("zh", cleanMandarinSpeechText(hanzi), source);
  add("vi", cleanVietnameseSpeechText(meaning), source);
 }
 for (const child of record.values()) if (child && typeof child === "object") walk(child, source);
}

for (const file of selected) walk(JSON.parse(readFileSync(file, "utf8")), stemOf(file));

writeFileSync(
 outPath,
 rows.map((row) => [row.language, row.id, row.text, row.source].join("\t")).join("\n") + "\n",
);
const count = (language: string) => rows.filter((row) => row.language === language).length;
console.log(
 `missing: zh=${count("zh")} vi=${count("vi")} (already in the pack: ${seen.size - rows.length})`,
);
