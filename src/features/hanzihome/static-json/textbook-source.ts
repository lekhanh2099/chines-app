import { z } from "zod";

import {
 textbookBlockSchema,
 textbookBookSchema,
 textbookLessonSchema,
 textbookSectionSchema,
} from "./textbook-catalog";

/**
 * How the content files name a word: by its id in the shared store (`words.json`), with the part of
 * speech and the meaning it has in that place.
 */
export const wordReferenceSchema = z.object({
 word: z.string().min(1),
 /** The other words of a row that teaches several at once ("样子 / 样", "fēn / fèn"). */
 otherWords: z.array(z.string().min(1)).optional(),
});

const wordRowSchema = wordReferenceSchema.extend({
 pos: z.string().optional(),
 meaning: z.string().optional(),
 /** What the row adds in further columns of its table, by column header. */
 cells: z.record(z.string(), z.string()).optional(),
});
export type WordRow = z.output<typeof wordRowSchema>;

export const textbookLessonSourceSchema = textbookLessonSchema.extend({
 sections: z.array(
  textbookSectionSchema.extend({
   blocks: z.array(textbookBlockSchema.extend({ words: z.array(wordRowSchema).optional() })),
  }),
 ),
 vocab: z.array(
  wordRowSchema.extend({
   id: z.string().min(1),
   pos: z.string(),
   meaning: z.string().min(1),
  }),
 ),
});
export type TextbookLessonSource = z.output<typeof textbookLessonSourceSchema>;

export const textbookBookSourceSchema = textbookBookSchema.extend({
 lessons: z.array(textbookLessonSourceSchema).min(1),
});
export type TextbookBookSource = z.output<typeof textbookBookSourceSchema>;
