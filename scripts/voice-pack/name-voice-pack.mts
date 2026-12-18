// Gives freshly generated clips (named <clip-id>.mp3) readable names, "feng-0ca7df.mp3", and rewrites
// manifest.json (clip id → file name) and index.tsv (language, file, text) for people to look clips up.
// Usage: node scripts/voice-pack/name-voice-pack.mts   (run after generate-voice-pack.py)
import { existsSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { voicePackFileStem } from "../../src/lib/speech/voice-pack-key.ts";
import { contentFiles, voicePackTexts } from "./voice-pack-content.mts";
import {
 VOICE_PACK_LANGUAGES,
 readVoicePackManifest,
 writeVoicePackManifest,
} from "./voice-pack-manifest.mts";

const packDir = join(process.cwd(), "public/audio/voice-pack");
const texts = new Map(
 voicePackTexts(contentFiles()).map((text) => [`${text.language}|${text.id}`, text]),
);
const manifest = readVoicePackManifest(packDir);
const index: string[] = ["language\tfile\ttext"];
let renamed = 0;
let unused = 0;

for (const language of VOICE_PACK_LANGUAGES) {
 const files = manifest.get(language) ?? new Map<string, string>();
 manifest.set(language, files);
 const dir = join(packDir, language);
 for (const name of readdirSync(dir)) {
  const id = /^([0-9a-f]{14})\.mp3$/u.exec(name)?.[1];
  if (id) files.set(id, id);
 }
 const taken = new Set(files.values());
 for (const [id, stem] of files) {
  if (!existsSync(join(dir, `${stem}.mp3`))) {
   files.delete(id);
   continue;
  }
  const text = texts.get(`${language}|${id}`);
  // A clip whose text left the content stays on disk but out of the pack.
  if (!text) {
   files.delete(id);
   unused += 1;
   continue;
  }
  if (stem === id) {
   const readable = voicePackFileStem(text.label, id);
   const next = taken.has(readable) ? `${readable}-${id.slice(6)}` : readable;
   renameSync(join(dir, `${stem}.mp3`), join(dir, `${next}.mp3`));
   taken.add(next);
   files.set(id, next);
   renamed += 1;
  }
  index.push([language, `${language}/${files.get(id)}.mp3`, text.text].join("\t"));
 }
}

writeVoicePackManifest(packDir, manifest);
writeFileSync(join(packDir, "index.tsv"), index.join("\n") + "\n");
console.log(
 `renamed ${renamed}, left out ${unused} clips no lesson uses; pack: ${VOICE_PACK_LANGUAGES.map((l) => `${l}=${manifest.get(l)?.size ?? 0}`).join(" ")}`,
);
