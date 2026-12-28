import type { NewCustomVocabItem } from "@/features/hanzihome/hooks/learning-state-update-model";

const hanziPattern = /[\u4e00-\u9fff]/u;

/** The columns of one line: cells of a table or a sheet, or text around a dash or a colon. */
function splitLine(line: string): string[] {
 if (line.includes("|")) {
  const cells = line.split("|").map((cell) => cell.trim());
  if (cells.at(0) === "") cells.shift();
  if (cells.at(-1) === "") cells.pop();
  return cells;
 }
 if (line.includes("\t")) return line.split("\t").map((cell) => cell.trim());
 if (/\s+[-–—:]\s+/u.test(line)) {
  return line
   .split(/\s+[-–—:]\s+/u)
   .map((cell) => cell.trim())
   .filter(Boolean);
 }
 const divider = [":", "-"].find((mark) => line.includes(mark));
 if (!divider) return [];
 const at = line.indexOf(divider);
 return [line.slice(0, at).trim(), line.slice(at + 1).trim()].filter(Boolean);
}

/**
 * The words of a pasted text, one per line: written form, pinyin and meaning, or only written form
 * and meaning. A fourth column is an example with its translation after it, or else a note. Lines
 * without a word are left out.
 */
export function parseWordList(text: string): NewCustomVocabItem[] {
 return text.split(/\r?\n/u).flatMap((rawLine): NewCustomVocabItem[] => {
  const line = rawLine.trim();
  const isTableRule = /^\|?[\s\-:|]+\|?$/u.test(line);
  const isTableHead = line.includes("中文") && line.includes("Pinyin");
  if (!line || isTableRule || isTableHead) return [];

  const columns = splitLine(line);
  const [first = "", second = "", third = "", fourth = "", fifth = ""] = columns;
  const isWord = hanziPattern.test(first) && (columns.length > 2 ? third : second) !== "";
  if (!isWord) return [];
  if (third) {
   const hasExample = hanziPattern.test(fourth);
   return [
    {
     hanzi: first,
     pinyin: second,
     meaning: third,
     exampleZh: hasExample ? fourth : undefined,
     exampleVi: (hasExample && fifth) || undefined,
     note: (hasExample ? fifth : fourth || fifth) || undefined,
    },
   ];
  }
  // "注册 (zhùcè) - đăng ký"
  const [, hanzi = first, pinyin = ""] =
   /^([\u4e00-\u9fff\s…，、]+)\s*[(（]([^)）]+)[)）]$/u.exec(first) ?? [];
  return [{ hanzi: hanzi.trim(), pinyin: pinyin.trim(), meaning: second }];
 });
}
