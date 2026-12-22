/**
 * Identity of a clip in the pre-generated voice pack (public/audio/voice-pack). A clip is looked up by
 * a hash of its text; manifest.json maps that hash to the clip's readable file name.
 * Pure and import-free: the generator scripts import this file directly with Node.
 */

export const VOICE_PACK_BASE_PATH = "/audio/voice-pack";
/**
 * Folder of the current clips in the Storage bucket. Clips are cached for a year, so re-encoded
 * clips go to a new folder instead of replacing files a browser may already hold.
 */
export const VOICE_PACK_REVISION = "v2";
export const VOICE_PACK_LANGUAGES: readonly string[] = ["zh", "vi"];

/** "zh" for a Mandarin voice, "vi" for a Vietnamese one, "" when the pack has no voice for it. */
export function voicePackLanguage(voice: string): string {
 const prefix = voice.trim().toLowerCase().slice(0, 2);
 return VOICE_PACK_LANGUAGES.includes(prefix) ? prefix : "";
}

export function normalizeVoicePackText(text: string): string {
 return text.normalize("NFC").replace(/\s+/gu, " ").trim();
}

/** cyrb53: a fast 53-bit string hash, written as 14 hex digits. */
export function hash53(value: string): string {
 let h1 = 0xdeadbeef;
 let h2 = 0x41c6ce57;
 for (let index = 0; index < value.length; index += 1) {
  const code = value.charCodeAt(index);
  h1 = Math.imul(h1 ^ code, 2654435761);
  h2 = Math.imul(h2 ^ code, 1597334677);
 }
 h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
 h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
 return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

export function voicePackClipId(language: string, text: string): string {
 return hash53(`${language}|${normalizeVoicePackText(text)}`);
}

/**
 * A readable file-name part for a clip: pinyin for Chinese, the text itself for Vietnamese, without
 * tone marks, since storage keys only take plain ASCII ("kāihù" → "kaihu", "Tính từ" → "tinh-tu").
 */
export function voicePackSlug(label: string): string {
 const slug = label
  .normalize("NFD")
  .replace(/\p{M}/gu, "")
  .replace(/[đĐ]/gu, "d")
  .toLowerCase()
  .replace(/[^a-z0-9]+/gu, "-")
  .replace(/^-+|-+$/gu, "")
  .slice(0, 40)
  .replace(/-+$/u, "");
 return slug || "clip";
}

/** "feng-0ca7df": the slug plus the start of the clip id, so words read alike keep apart. */
export function voicePackFileStem(label: string, id: string): string {
 return `${voicePackSlug(label)}-${id.slice(0, 6)}`;
}

/** `base` is the pack's folder: the app's own public folder, or a storage bucket's public URL. */
export function voicePackClipPath(
 language: string,
 stem: string,
 base = VOICE_PACK_BASE_PATH,
): string {
 return `${base}/${language}/${stem}.mp3`;
}
