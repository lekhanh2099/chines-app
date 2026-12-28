/**
 * The pinyin of a word the learner types. Empty where the dictionary cannot be loaded, such as
 * without a network; the word is saved without a reading then.
 */
export async function suggestPinyin(hanzi: string): Promise<string> {
 try {
  const { wordPinyin } = await import("./word-pinyin");
  return wordPinyin(hanzi);
 } catch {
  return "";
 }
}
