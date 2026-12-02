import {
 type ErrorCorrectionDataset,
 ErrorCorrectionDatasetSchema,
 type GrammarDrillsDataset,
 GrammarDrillsDatasetSchema,
 type WordOrderDataset,
 WordOrderDatasetSchema,
} from "./exam-hub.schema";

let cachedErrorCorrection: ErrorCorrectionDataset | undefined;
let cachedWordOrder: WordOrderDataset | undefined;
let cachedGrammarDrills: GrammarDrillsDataset | undefined;

export async function loadErrorCorrectionDataset(): Promise<ErrorCorrectionDataset> {
 if (!cachedErrorCorrection) {
  const rawModule = await import("../data/error-correction-data.json");
  cachedErrorCorrection = ErrorCorrectionDatasetSchema.parse(rawModule.default);
 }
 return cachedErrorCorrection;
}

export async function loadWordOrderDataset(): Promise<WordOrderDataset> {
 if (!cachedWordOrder) {
  const rawModule = await import("../data/word-order-data.json");
  cachedWordOrder = WordOrderDatasetSchema.parse(rawModule.default);
 }
 return cachedWordOrder;
}

export async function loadGrammarDrillsDataset(): Promise<GrammarDrillsDataset> {
 if (!cachedGrammarDrills) {
  const rawModule = await import("../data/grammar-drills-data.json");
  cachedGrammarDrills = GrammarDrillsDatasetSchema.parse(rawModule.default);
 }
 return cachedGrammarDrills;
}
