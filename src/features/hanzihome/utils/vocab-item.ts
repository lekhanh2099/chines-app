import type { NewCustomVocabItem } from "@/features/hanzihome/hooks/learning-state-update-model";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { spokenPartOfSpeech } from "@/features/hanzihome/utils/part-of-speech";

export function getVocabDisplayMeaning(item: HanziHomeVocabItem) {
 return item.meaning.short_definition_vi || item.meaning.meaning_vi;
}

/** The word's part of speech as read aloud before its meaning, e.g. "Tính từ". */
export function spokenItemPartOfSpeech(item: HanziHomeVocabItem) {
 return spokenPartOfSpeech(item.pos.raw_cn, item.pos.raw_vi);
}

/** How many Chinese characters the word has, so a learner can tell 疯 from 疯狂. */
export function getVocabHanziCount(item: HanziHomeVocabItem) {
 return item.hanzi.match(/\p{Script=Han}/gu)?.length ?? 0;
}

/** What the learner keeps of a word they save from a study deck. */
export function vocabItemToSave(item: HanziHomeVocabItem): NewCustomVocabItem {
 const [example] = item.examples;
 return {
  wordId: item.wordId,
  placeId: item.placeId,
  hanzi: item.hanzi,
  pinyin: item.pinyin,
  hanviet: item.meaning.hanviet,
  meaning: getVocabDisplayMeaning(item) || item.hanzi,
  pos: item.pos.raw_vi,
  exampleZh: example?.zh,
  exampleVi: example?.vi,
 };
}
