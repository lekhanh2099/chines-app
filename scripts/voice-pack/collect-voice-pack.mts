// Lists the vocabulary clips the voice pack still lacks, as a TSV for generate-voice-pack.py.
// Usage: node scripts/voice-pack/collect-voice-pack.mts <out.tsv> [source-file-stem ...]
// With stems (e.g. business-chinese hanyu-q3-xia), only those files, in that order; otherwise all of them.
// After generating, run name-voice-pack.mts to give the new clips readable names.
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { contentFiles, voicePackTexts } from "./voice-pack-content.mts";
import { readVoicePackManifest } from "./voice-pack-manifest.mts";

const packDir = join(process.cwd(), "public/audio/voice-pack");
const [outPath, ...stems] = process.argv.slice(2);
if (!outPath) throw new Error("usage: collect-voice-pack.mts <out.tsv> [source ...]");

const manifest = readVoicePackManifest(packDir);
const texts = voicePackTexts(contentFiles(stems));
const rows = texts.filter(
 (text) =>
  !manifest.get(text.language)?.has(text.id) &&
  !existsSync(join(packDir, text.language, `${text.id}.mp3`)),
);

writeFileSync(
 outPath,
 rows.map((row) => [row.language, row.id, row.text, row.source].join("\t")).join("\n") + "\n",
);
const count = (language: string) => rows.filter((row) => row.language === language).length;
console.log(
 `missing: zh=${count("zh")} vi=${count("vi")} (already in the pack: ${texts.length - rows.length})`,
);
