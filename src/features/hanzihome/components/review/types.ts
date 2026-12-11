import type { ReviewItem as ReviewSessionItem } from "@/features/hanzihome/hooks/useVocabReviewSession";
import type { HanziHomeLesson, UserLearningState } from "@/features/hanzihome/types";

export type ReviewBookmarkHandler = (
 scope: keyof UserLearningState["bookmarks"],
 id: string,
) => void;

export type FlashcardDetailDialogProps = {
 item: ReviewSessionItem;
 open: boolean;
 onOpenChange: (open: boolean) => void;
 learningState: UserLearningState;
 lesson: HanziHomeLesson;
 onToggleBookmark?: ReviewBookmarkHandler;
};
