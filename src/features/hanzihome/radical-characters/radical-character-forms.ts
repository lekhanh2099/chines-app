import radicalCharacterForms from "../static-json/radical-character-forms.json";

const explainedForms = new Set(radicalCharacterForms.forms);

/** Distinct characters of `text` that have an explanation, in reading order. */
export function explainedCharactersIn(text: string): string[] {
 return [...new Set(text)].filter((character) => explainedForms.has(character));
}

/** The radical list with one explained character open over it. */
export function radicalCharacterHref(hanzi: string): string {
 return `/radicals?character=${encodeURIComponent(hanzi)}`;
}

/** The radical list with one of its radicals open over it. */
export function radicalHref(radicalId: string): string {
 return `/radicals?radical=${encodeURIComponent(radicalId)}`;
}
