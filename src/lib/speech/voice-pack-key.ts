/**
 * Identity of a clip in the pre-generated voice pack (public/audio/voice-pack).
 * Pure and import-free: the generator scripts import this file directly with Node.
 */

export const VOICE_PACK_BASE_PATH = "/audio/voice-pack";
export const VOICE_PACK_MANIFEST_PATH = `${VOICE_PACK_BASE_PATH}/manifest.json`;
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
function hash53(value: string): string {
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

export function voicePackClipPath(language: string, id: string): string {
 return `${VOICE_PACK_BASE_PATH}/${language}/${id}.mp3`;
}
