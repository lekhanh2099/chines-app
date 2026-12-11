/**
 * Separable words (离合词): two-part words whose parts can be split. Most are
 * verb-object (见面 → 见了面, 睡觉 → 睡好觉, 生气 → 生他的气); a few are
 * verb-complement (看见 → 看得见) or subject-predicate (头疼 → 头有点儿疼).
 * Textbooks mark them with a gap in the pinyin; the reader colors both parts of
 * each occurrence, joined or split, by structure.
 */

// Reviewed HSK 1-5 verb-object words that textbooks teach as separable.
const VERB_OBJECT_WORDS: readonly string[] = [
 "帮忙",
 "见面",
 "睡觉",
 "洗澡",
 "结婚",
 "离婚",
 "毕业",
 "生气",
 "跑步",
 "唱歌",
 "跳舞",
 "游泳",
 "散步",
 "上课",
 "下课",
 "上班",
 "下班",
 "请假",
 "考试",
 "照相",
 "聊天",
 "说话",
 "打针",
 "看病",
 "住院",
 "排队",
 "报名",
 "发烧",
 "开会",
 "理发",
 "道歉",
 "鞠躬",
 "握手",
 "吵架",
 "打架",
 "担心",
 "操心",
 "伤心",
 "吃亏",
 "吃惊",
 "着急",
 "生病",
 "出差",
 "加班",
 "搬家",
 "刷牙",
 "叹气",
 "鼓掌",
 "化妆",
 "洗手",
 "做饭",
 "吃饭",
 "起床",
 "放假",
 "拍照",
 "发言",
 "让步",
 "投票",
 "干杯",
 "上网",
 "打球",
 "开车",
 "费心",
 "受伤",
 "失业",
 "就业",
 "留学",
 "念书",
];

// Verb-complement words split by potential 得/不: 看得见, 听不懂, 离不开.
const VERB_COMPLEMENT_WORDS: readonly string[] = [
 "看见",
 "听见",
 "遇见",
 "看懂",
 "听懂",
 "打开",
 "打倒",
 "打破",
 "推翻",
 "记住",
 "离开",
];

// Subject-predicate words split by a degree or negating adverb: 头有点儿疼, 心太软.
const SUBJECT_PREDICATE_WORDS: readonly string[] = [
 "头疼",
 "头痛",
 "心疼",
 "心软",
 "心急",
 "心慌",
 "心酸",
 "嘴硬",
 "手软",
 "眼红",
 "胆小",
];

// Joined spellings that are a different word (生气勃勃 vigor, 下班车 next bus)
// or head a noun compound (留学生, 说话人, 毕业证, 照相机, 游泳池).
const JOINED_EXCEPTIONS = /^(?:生气勃勃|下班车|上课本)/u;
const NOUN_COMPOUND_SUFFIX = /^[生人证机馆池店师品员率典卷室费]/u;

/** One structural kind of separable word and what may separate its two parts. */
export type SeparableVerbStructure = {
 /** Stable id the reader styles by. */
 id: string;
 words: readonly string[];
 insertion: RegExp;
 /** Text right after a joined word that makes it head a noun compound instead. */
 nounCompoundSuffix: RegExp;
};

// Matches nothing: the structure has no noun-compound reading.
const NO_SUFFIX = /(?!)/u;

/** Separable word kinds, verb-object (about 97% of them) first. */
export const SEPARABLE_VERB_STRUCTURES: readonly SeparableVerbStructure[] = [
 {
  id: "verb-object",
  words: VERB_OBJECT_WORDS,
  // Aspect particles, numerals and measure words, possessors, and resultative
  // or descriptive modifiers.
  insertion:
   /^[了过着一两三四五六七八九十几半这那个次顿场回会儿天年小时趟口点我你他她它们的谁人家好大小完不什么长整多少些饱够]{1,6}$/u,
  nounCompoundSuffix: NOUN_COMPOUND_SUFFIX,
 },
 {
  id: "verb-complement",
  words: VERB_COMPLEMENT_WORDS,
  insertion: /^[得不]$/u,
  nounCompoundSuffix: NO_SUFFIX,
 },
 {
  id: "subject-predicate",
  words: SUBJECT_PREDICATE_WORDS,
  insertion: /^(?:有点儿?|特别|非常|[很太真挺好不也都又还更最可])+$/u,
  nounCompoundSuffix: NO_SUFFIX,
 },
];
// 的 right after the verb or an aspect particle makes a relative clause, not an
// insertion: 他说的话, 说过的话, 做的饭 (生他的气 and 生这么大的气 stay).
const RELATIVE_CLAUSE = /^的|[了过着]的/u;

export type SeparableVerbMatch = {
 word: string;
 structure: SeparableVerbStructure;
 /** Code-unit offsets of the verb part. */
 verbStart: number;
 verbEnd: number;
 /** Code-unit offsets of the object part; equal to verbEnd when joined. */
 objectStart: number;
 objectEnd: number;
};

const wordSegmenter = new Intl.Segmenter("zh-CN", { granularity: "word" });
type SeparableVerbEntry = { word: string; structure: SeparableVerbStructure };
const verbsByFirstChar = new Map<string, SeparableVerbEntry[]>();
for (const structure of SEPARABLE_VERB_STRUCTURES) {
 for (const word of structure.words) {
  const [verb] = Array.from(word);
  if (verb === undefined) continue;
  verbsByFirstChar.set(verb, [...(verbsByFirstChar.get(verb) ?? []), { word, structure }]);
 }
}

// Adverbs the segmenter fuses with a following verb (不担心, 一下课).
const FUSED_ADVERBS = /^[一不没别很要会也都在正已还才就]+$/u;

/**
 * The verb's character continues a word that began before it (马上|课 is not
 * 上课), unless the word repeats the verb (散散步) or is only a fused adverb and
 * the object still ends a word (一下课就走, but not 复述一下课文).
 */
function startsInsideWord(
 segments: readonly Intl.SegmentData[],
 index: number,
 objectEnd: number,
): boolean {
 const covering = segments.find(
  (segment) => segment.index < index && index < segment.index + segment.segment.length,
 );
 if (covering === undefined) return false;
 const prefix = covering.segment.slice(0, index - covering.index);
 // A reduplicated verb (散散步, 聊聊天) keeps its separable verb.
 if (prefix === covering.segment.slice(prefix.length, prefix.length * 2)) return false;
 const fusedAdverb = FUSED_ADVERBS.test(prefix);
 const objectEndsWord = segments.some(
  (segment) => segment.index + segment.segment.length === objectEnd,
 );
 return !(fusedAdverb && objectEndsWord);
}

/**
 * Find every separable verb in a text, joined (聊天) or split (见了面). A split
 * occurrence needs the verb to start a segmented word that does not reach past
 * the object (意见, 生活 are not verbs here) and the object to end one (见了面包
 * is not 见…面).
 */
export function findSeparableVerbs(text: string): SeparableVerbMatch[] {
 const segments = [...wordSegmenter.segment(text)];
 const segmentEnds = new Set(segments.map((segment) => segment.index + segment.segment.length));
 const segmentByStart = new Map(segments.map((segment) => [segment.index, segment.segment]));
 const matches: SeparableVerbMatch[] = [];
 let index = 0;
 while (index < text.length) {
  const verb = text[index] ?? "";
  const candidates = verbsByFirstChar.get(verb);
  let matched: SeparableVerbMatch | null = null;
  for (const { word, structure } of candidates ?? []) {
   const object = word.slice(verb.length);
   if (text.startsWith(word, index)) {
    if (
     JOINED_EXCEPTIONS.test(text.slice(index)) ||
     structure.nounCompoundSuffix.test(text.slice(index + word.length)) ||
     startsInsideWord(segments, index, index + word.length)
    )
     continue;
    matched = {
     word,
     structure,
     verbStart: index,
     verbEnd: index + verb.length,
     objectStart: index + verb.length,
     objectEnd: index + word.length,
    };
    break;
   }
   const verbSegment = segmentByStart.get(index);
   const objectStart = text.indexOf(object, index + verb.length);
   if (verbSegment === undefined || objectStart < 0) continue;
   const insertion = text.slice(index + verb.length, objectStart);
   if (
    !structure.insertion.test(insertion) ||
    RELATIVE_CLAUSE.test(insertion) ||
    index + verbSegment.length > objectStart + object.length ||
    !segmentEnds.has(objectStart + object.length)
   )
    continue;
   matched = {
    word,
    structure,
    verbStart: index,
    verbEnd: index + verb.length,
    objectStart,
    objectEnd: objectStart + object.length,
   };
   break;
  }
  if (matched === null) {
   index += verb.length || 1;
   continue;
  }
  matches.push(matched);
  index = matched.objectEnd;
 }
 return matches;
}
