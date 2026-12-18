/** Text cleaning applied before speech synthesis. Pure: shared by the app and the voice-pack scripts. */

export function cleanVietnameseSpeechText(text: string): string {
 return text
  .replace(/(?:^|(?<=[\s(,;]))VD\s*:/giu, "Ví dụ:")
  .replace(/(?:^|(?<=[\s(,;]))đt\.?(?=\s|$|[),;])/giu, "động từ")
  .replace(/(?:^|(?<=[\s(,;]))dt\.?(?=\s|$|[),;])/giu, "danh từ")
  .replace(/(?:^|(?<=[\s(,;]))tt\.?(?=\s|$|[),;])/giu, "tính từ")
  .replace(/(?:^|(?<=[\s(,;]))pt\.?(?=\s|$|[),;])/giu, "phó từ")
  .replace(/(?:^|(?<=[\s(,;]))lt\.?(?=\s|$|[),;])/giu, "lượng từ")
  .replace(/[\u4e00-\u9fff]+/gu, " ")
  .replace(/[，。！？；：、“”‘’（）【】《》〈〉]/gu, " ")
  .replace(/[_＿]{2,}/gu, ", ")
  .replace(/(?:…+|\.{2,})/gu, ", ")
  .replace(/\s*(?:\/|→|➔|=>|;)\s*/gu, ", ")
  .replace(/\(\s*[,;.]*\s*\)/gu, "")
  .replace(/\[\s*[,;.]*\s*\]/gu, "")
  .replace(/\s+,/gu, ",")
  .replace(/(?:,\s*){2,}/gu, ", ")
  .replace(/^\s*[,;.]+\s*|\s*[,;]+\s*$/gu, "")
  .replace(/\s+/gu, " ")
  .trim();
}

export function cleanMandarinSpeechText(text: string): string {
 const withoutNumbering = text
  .replace(/^\s*(?:\([0-9一二三四五六七八九十]+\)|[①②③④⑤⑥⑦⑧⑨⑩]|\d+[.、)）])\s*/u, "")
  .replace(/[_＿]{2,}/gu, "，")
  .replace(/…+/gu, "，")
  .replace(/\([^()\u4e00-\u9fff]*[A-Za-zÀ-ỹ][^()\u4e00-\u9fff]*\)/gu, "")
  .replace(/（[^（）\u4e00-\u9fff]*[A-Za-zÀ-ỹ][^（）\u4e00-\u9fff]*）/gu, "")
  .replace(/\[[^[\]\u4e00-\u9fff]*[A-Za-zÀ-ỹ][^[\]\u4e00-\u9fff]*\]/gu, "")
  .trim();

 if (/[\u4e00-\u9fff]/u.test(withoutNumbering) && /[À-ỹ]/u.test(withoutNumbering)) {
  const chineseChunks = (
   withoutNumbering.match(/[\p{Script=Han}\p{Number}%％，。！？；：、“”‘’《》]+/gu) ?? []
  )
   .map((segment) => segment.trim())
   .filter((segment) => /[\u4e00-\u9fff]/u.test(segment));
  if (chineseChunks.length > 0) {
   return chineseChunks.join("，");
  }
 }

 return withoutNumbering
  .replace(/(?:，\s*){2,}/gu, "，")
  .replace(/^\s*，+\s*|\s*，+\s*$/gu, "")
  .replace(/\s+/gu, " ")
  .trim();
}
