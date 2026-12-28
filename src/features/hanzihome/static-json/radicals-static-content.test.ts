import { expect, it } from "vitest";

import radicalCharacters from "./radical-characters.json";
import { getRadicals } from "./radicals-static-content";

const radicals = getRadicals();

it("lists every radical once, in order, with the content its page shows", () => {
 expect(new Set(radicals.map((radical) => radical.id)).size).toBe(radicals.length);
 const order = radicals.map((radical) => radical.index);
 expect(order).toEqual([...new Set(order)].sort((left, right) => left - right));
 const incomplete = radicals.filter(
  (radical) =>
   !radical.nameVi?.trim() ||
   !radical.strokes ||
   !radical.coreMeaning.modern?.trim() ||
   !radical.recognition?.trim(),
 );
 expect(incomplete).toEqual([]);
});

it("has the radical of every set of explained characters that names one", () => {
 const ids = new Set(radicals.map((radical) => radical.id));
 const missing = radicalCharacters.radicals
  .map((set) => set.radicalId)
  .filter((radicalId) => radicalId !== "" && !ids.has(radicalId));
 expect(missing).toEqual([]);
});
