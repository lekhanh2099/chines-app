import type {
 HanziReaderFont,
 HanziReaderSize,
 LessonTextDisplaySettings,
} from "@/features/hanzihome/types";
import {
 defaultLessonTextDisplaySettings,
 defaultTextbookDisplaySettings,
} from "@/features/hanzihome/utils/learning-state";

export type LessonDisplayMode = LessonTextDisplaySettings;
export type { HanziReaderFont, HanziReaderSize };

export const DEFAULT_LESSON_DISPLAY_MODE: LessonDisplayMode = defaultLessonTextDisplaySettings;
export { defaultTextbookDisplaySettings };
