import { z } from "zod";

import { versionedContentUrl } from "@/lib/content-version";

import { textbookLessonSchema, type TextbookLesson } from "./textbook-catalog";

const textbookLessonResponseSchema = z.object({ lesson: textbookLessonSchema });

/** Where a lesson is served, the same for every deployment. */
export function textbookLessonPath(bookKey: TextbookLesson["bookKey"], lessonNumber: number) {
 return `/api/hanzihome/textbooks/${bookKey}/lessons/${lessonNumber}`;
}

export function textbookLessonUrl(bookKey: TextbookLesson["bookKey"], lessonNumber: number) {
 return versionedContentUrl(textbookLessonPath(bookKey, lessonNumber));
}

/** One textbook lesson from the server. */
export async function fetchTextbookLesson(
 bookKey: TextbookLesson["bookKey"],
 lessonNumber: number,
 signal?: AbortSignal,
): Promise<TextbookLesson> {
 const response = await fetch(textbookLessonUrl(bookKey, lessonNumber), { signal });
 if (!response.ok) throw new Error(`Textbook lesson failed with status ${response.status}`);
 return textbookLessonResponseSchema.parse(await response.json()).lesson;
}
