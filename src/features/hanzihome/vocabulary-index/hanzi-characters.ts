import { extractChinese } from "@/lib/text/chinese-utils";

const HANZI_CHAR_REGEX = /[\u4e00-\u9fff]/;

export function getUniqueChineseCharacters(text: string): string[] {
 return Array.from(
  new Set(Array.from(extractChinese(text)).filter((character) => HANZI_CHAR_REGEX.test(character))),
 );
}
