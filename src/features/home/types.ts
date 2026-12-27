import type { UserLearningState } from "@/features/hanzihome/types";
import type { NoteListItem } from "@/services/notes/notes.service";

export type HomeLessonTarget = {
 href: string;
 title: string;
 titleZh: string;
 courseTitle: string;
 lessonNumber: number;
 module: NonNullable<UserLearningState["settings"]["bookResume"]>[string]["module"];
 isRecent: boolean;
};

export type HomeCourseGroup = {
 id: string;
 title: string;
 books: { id: string; title: string; lesson: HomeLessonTarget | null }[];
};

/** One library book with its resume (or start) target; `id` is the `bookResume` key. */
export type HomeResumeBook = HomeCourseGroup["books"][number];

type HomeLearningPulse = {
 bookmarkedCount: number;
 readerCompletedCount: number;
 readerDocumentCount: number;
 overviewAvailable: boolean;
 overviewLoading: boolean;
 overviewUnavailable: boolean;
};

export type HomeDashboardModel = {
 courses: HomeCourseGroup[];
 /** Books being studied, most recent first (see `buildHomeResumeBooks`). */
 resumeBooks: HomeResumeBook[];
 /** When each book was last studied, by its id. */
 studiedAt: UserLearningState["settings"]["bookLastStudiedAt"];
 catalogUnavailable: boolean;
 learningPulse: HomeLearningPulse;
 retryLearningOverview: () => void;
 recentNotes: NoteListItem[];
 recentNotesLoading: boolean;
 recentNotesUnavailable: boolean;
 retryRecentNotes: () => void;
 isLoading: boolean;
};
