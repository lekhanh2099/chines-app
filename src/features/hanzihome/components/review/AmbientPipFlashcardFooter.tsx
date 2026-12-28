"use client";

import { BookmarkPlus, Check, ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { NewCustomVocabItem } from "@/features/hanzihome/hooks/learning-state-update-model";
import { useSavedWord } from "@/features/hanzihome/vocabulary-index/useSavedWord";

/** Previous / flip / next navigation, the bookmark of the word on show and the interval cycler. */
export function AmbientPipFlashcardFooter({
 handlePrev,
 handleToggleFlip,
 handleNext,
 word,
 handleCycleInterval,
 intervalSeconds,
}: {
 handlePrev: () => void;
 handleToggleFlip: () => void;
 handleNext: () => void;
 /** The word on show, as the learner would save it. */
 word: NewCustomVocabItem;
 handleCycleInterval: () => void;
 intervalSeconds: number;
}) {
 const t = useTranslations("Vocab.cards");
 const { isSaved, toggle } = useSavedWord(word);

 return (
  <div className="flex items-center justify-between border-t border-border-default/40 bg-surface-muted/20 px-3 py-1.5 text-xs">
   <div className="flex items-center gap-1">
    <Button
     type="button"
     variant="ghost"
     size="compact"
     onClick={handlePrev}
     aria-label="Từ trước đó"
    >
     <ChevronLeft className="size-3.5" />
     <span className="hidden sm:inline">Trước</span>
    </Button>

    <Button
     type="button"
     variant="outline"
     size="compact"
     onClick={handleToggleFlip}
     aria-label="Lật thẻ"
    >
     <RotateCw className="size-3" />
     <span>Lật thẻ</span>
    </Button>

    <Button
     type="button"
     variant="ghost"
     size="compact"
     onClick={handleNext}
     aria-label="Từ tiếp theo"
    >
     <span className="hidden sm:inline">Tiếp</span>
     <ChevronRight className="size-3.5" />
    </Button>
   </div>

   <div className="flex items-center gap-1">
    <Button
     type="button"
     variant={isSaved ? "active" : "ghost"}
     size="compact"
     onClick={toggle}
     title={t(isSaved ? "savedInVaultTitle" : "saveToVaultTitle")}
     aria-label={t(isSaved ? "removeFromVaultAria" : "saveToVaultAria", { hanzi: word.hanzi })}
    >
     {isSaved ? <Check className="size-3.5" /> : <BookmarkPlus className="size-3.5" />}
     <span className="hidden sm:inline">{t(isSaved ? "saved" : "save")}</span>
    </Button>
    <StudyInstructionText variant="caption" tone="muted">
     Chu kỳ:
    </StudyInstructionText>
    <Button
     type="button"
     variant="ghost"
     size="compact"
     onClick={handleCycleInterval}
     aria-label={`Chu kỳ đổi từ: ${intervalSeconds} giây`}
    >
     {`${intervalSeconds}s`}
    </Button>
   </div>
  </div>
 );
}
