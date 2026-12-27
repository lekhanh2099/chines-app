import type { ContinueItem } from "@/features/skills-hub/components/ContinueStrip";

/** With the latest textbook and the latest note this makes the five places of the strip. */
const MAX_SKILL_ITEMS = 3;

/**
 * The latest textbook and the latest skills, the most recent first. The note stands last whatever its
 * age: it arrives over the network after the others, which must not move under the finger.
 */
export function pickContinueItems({
 bookItems,
 skillItems,
 noteItems,
}: {
 bookItems: readonly ContinueItem[];
 /** The most recent first. */
 skillItems: readonly ContinueItem[];
 noteItems: readonly ContinueItem[];
}): ContinueItem[] {
 const time = (item: ContinueItem) => Date.parse(item.at ?? "1970");
 return [
  ...[...bookItems.slice(0, 1), ...skillItems.slice(0, MAX_SKILL_ITEMS)].toSorted(
   (left, right) => time(right) - time(left),
  ),
  ...noteItems.slice(0, 1),
 ];
}
