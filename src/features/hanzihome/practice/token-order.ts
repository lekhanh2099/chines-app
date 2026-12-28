/**
 * The positions of the words that make up `text` in this order, spaces aside; empty when the words
 * do not add up to it.
 */
export function findTokenOrder(tokens: readonly string[], text: string): readonly number[] {
 const target = text.replace(/\s+/gu, "");
 const words = tokens.map((token) => token.replace(/\s+/gu, ""));

 const orderFrom = (start: number, used: readonly number[]): readonly number[] => {
  if (start === target.length) return used;
  // A repeated word leads to the same result, so each word is tried once per position.
  const tried = new Set<string>();
  for (const [index, word] of words.entries()) {
   if (!word || used.includes(index) || tried.has(word)) continue;
   tried.add(word);
   if (!target.startsWith(word, start)) continue;
   const order = orderFrom(start + word.length, [...used, index]);
   if (order.length > 0) return order;
  }
  return [];
 };

 return target ? orderFrom(0, []) : [];
}
