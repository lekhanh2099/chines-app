// Builds the vendored pinyin lexicon subset from @pinyin-pro/data's modern
// dictionary (based on 现代汉语词典, ISC licence). Only the facts the contextual
// engine needs are kept, so the client bundle does not carry the 1.9 MB source:
// - neutralTone: words whose standard reading has a neutral-tone syllable
//   (老实 lǎo shi, 虫子 chóng zi). Words with 一/不 (sandhi spellings) and 儿
//   (handled by the erhua rule) are excluded;
// - diWords: words in which 地 is the noun dì (土地, 地方, 特地), so the
//   adverbial particle rule can treat every other modifier + 地 + predicate as de;
// - lexicalEr: words in which 儿 is the syllable ér (儿子, 婴儿), so every other
//   儿 after a Hanzi is read as the rhotic suffix r.
// The output is generated and must not be edited by hand.
// Run: npm run content:pinyin-lexicon
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SOURCE_PACKAGE = "@pinyin-pro/data@1.3.1";
const OUTPUT_FILE = path.resolve("src/lib/pronunciation/pinyin-lexicon.generated.json");
const HAN_WORD = /^\p{Script=Han}{2,4}$/u;
const TONED_SYLLABLE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/u;

function loadModernDictionary() {
 const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "pinyin-lexicon-"));
 try {
  const tarball = execFileSync("npm", ["pack", SOURCE_PACKAGE, "--silent"], {
   cwd: workDir,
   encoding: "utf8",
  }).trim();
  execFileSync("tar", ["-xzf", tarball, "package/json/modern.json"], { cwd: workDir });
  return JSON.parse(fs.readFileSync(path.join(workDir, "package/json/modern.json"), "utf8"));
 } finally {
  fs.rmSync(workDir, { recursive: true, force: true });
 }
}

function syllablesOf(word, reading) {
 const syllables = reading.split(" ");
 return Array.from(word).length === syllables.length ? syllables : null;
}

function buildLexicon(dictionary) {
 const neutralTone = {};
 const diWords = [];
 const lexicalEr = [];
 for (const [word, [reading]] of Object.entries(dictionary).sort(([left], [right]) =>
  left < right ? -1 : left > right ? 1 : 0,
 )) {
  if (!HAN_WORD.test(word)) continue;
  const syllables = syllablesOf(word, reading);
  if (syllables === null) continue;
  const chars = Array.from(word);
  if (!/[一不儿]/u.test(word) && syllables.some((syllable) => !TONED_SYLLABLE.test(syllable))) {
   neutralTone[word] = reading;
  }
  if (chars.some((char, index) => char === "地" && syllables[index] === "dì")) diWords.push(word);
  if (chars.some((char, index) => char === "儿" && syllables[index] === "ér")) lexicalEr.push(word);
 }
 return { source: SOURCE_PACKAGE, neutralTone, diWords, lexicalEr };
}

fs.writeFileSync(OUTPUT_FILE, `${JSON.stringify(buildLexicon(loadModernDictionary()), null, 1)}\n`);
console.log(`Wrote ${path.relative(process.cwd(), OUTPUT_FILE)}`);
