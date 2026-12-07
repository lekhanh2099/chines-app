import { z } from "zod";

/** How the sentence text is shown: characters only, with pinyin, or hidden to practise by ear. */
export const scriptDisplayModeSchema = z.enum(["hanzi", "pinyin", "hidden"]);
export type ScriptDisplayMode = z.infer<typeof scriptDisplayModeSchema>;
