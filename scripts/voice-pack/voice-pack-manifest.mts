// manifest.json of the voice pack: clip id (hash of the text) → readable file name, per language.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const VOICE_PACK_LANGUAGES = ["zh", "vi"];

export function readVoicePackManifest(packDir: string): Map<string, Map<string, string>> {
 const manifest = new Map(
  VOICE_PACK_LANGUAGES.map((language) => [language, new Map<string, string>()]),
 );
 const path = join(packDir, "manifest.json");
 if (!existsSync(path)) return manifest;
 const body = JSON.parse(readFileSync(path, "utf8"));
 for (const language of VOICE_PACK_LANGUAGES) {
  const files = body[language];
  // An older manifest listed bare ids; those clips are still named by their id.
  if (Array.isArray(files)) {
   for (const id of files) manifest.get(language)?.set(String(id), String(id));
  } else if (files && typeof files === "object") {
   for (const [id, stem] of Object.entries(files)) manifest.get(language)?.set(id, String(stem));
  }
 }
 return manifest;
}

export function writeVoicePackManifest(
 packDir: string,
 manifest: Map<string, Map<string, string>>,
) {
 const body = Object.fromEntries(
  VOICE_PACK_LANGUAGES.map((language) => [
   language,
   Object.fromEntries([...(manifest.get(language) ?? [])].sort(([a], [b]) => a.localeCompare(b))),
  ]),
 );
 writeFileSync(join(packDir, "manifest.json"), JSON.stringify(body) + "\n");
}
