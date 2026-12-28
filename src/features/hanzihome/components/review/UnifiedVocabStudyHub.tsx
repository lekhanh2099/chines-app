"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { PictureInPicture2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { AppLoading } from "@/components/ui/feedback/app-loading";
import { Card } from "@/components/ui/layout/card";
import { useDocumentPip } from "@/features/hanzihome/hooks/useDocumentPip";
import { AddWordButton } from "@/features/hanzihome/vocabulary-index/AddWordButton";
import { cn } from "@/lib/utils";
import type { UniversalPipMode } from "./UniversalAmbientPip";
import { UnifiedVocabStudyHubInlineFlow } from "./UnifiedVocabStudyHubInlineFlow";
import { UnifiedVocabStudyHubLessonPicker } from "./UnifiedVocabStudyHubLessonPicker";
import {
 AnyLessonScopeSelect,
 BookmarkedLessonScopeSelect,
 DeckRetryButton,
 ItVocabScopeSelect,
} from "./UnifiedVocabStudyHubScopeSelects";
import { VocabHubSourceSelect } from "./UnifiedVocabStudyHubSourceSelect";
import { useVocabStudyHubDeck } from "./useVocabStudyHubDeck";
import type { HubSourceMode } from "./vocab-hub-model";
import { countVocabWeakness, useVocabWeaknessMap } from "./vocab-weakness-store";

const UniversalAmbientPip = dynamic(
 () => import("./UniversalAmbientPip").then((module) => module.UniversalAmbientPip),
 { loading: () => <AppLoading variant="section" /> },
);

export type { HubSourceMode } from "./vocab-hub-model";

type UnifiedVocabStudyHubProps = {
 readonly defaultSource?: HubSourceMode;
 readonly defaultOpenInline?: boolean;
 /** Page-level action shown beside "Làm tiếp" in the inline layout. */
 readonly headerAction?: ReactNode;
 /** From `lg`, the hub fills its parent and only the word cards scroll. */
 readonly fillHeight?: boolean;
};

/** Short source label for each lesson or IT topic of the deck; names the book when several mix. */
function useLessonLabels({
 anyLesson,
 itCorpus,
 selectedBookmarkedLessons,
}: ReturnType<typeof useVocabStudyHubDeck>) {
 const tHub = useTranslations("BusinessChinese.vocabHub.workspace");
 return useMemo(() => {
  const checkedLibraryIds = new Set(anyLesson.checkedLessonIds);
  const labelledLessons = [
   ...selectedBookmarkedLessons,
   ...anyLesson.textbookGroups
    .flatMap((group) => group.lessons)
    .filter((lesson) => checkedLibraryIds.has(lesson.id)),
  ];
  const isMultiBook = new Set(labelledLessons.map((lesson) => lesson.bookKey)).size > 1;
  return new Map([
   ...labelledLessons.map((lesson): [string, string] => [
    lesson.id,
    isMultiBook
     ? tHub("lessonInBook", { book: lesson.bookLabel, number: lesson.number })
     : tHub("lessonNumber", { number: lesson.number }),
   ]),
   ...itCorpus.groups.map((group): [string, string] => [group.id, group.label]),
  ]);
 }, [
  anyLesson.checkedLessonIds,
  anyLesson.textbookGroups,
  itCorpus.groups,
  selectedBookmarkedLessons,
  tHub,
 ]);
}

export function UnifiedVocabStudyHub({
 defaultSource = "bookmarked-lessons",
 defaultOpenInline = false,
 headerAction,
 fillHeight = false,
}: UnifiedVocabStudyHubProps) {
 const tHub = useTranslations("BusinessChinese.vocabHub.workspace");
 const weaknessMap = useVocabWeaknessMap();

 // Inline & PiP Flow State
 const [activeFlowMode] = useState<UniversalPipMode>("dictation");
 const [isInAppFloatingOpen, setIsInAppFloatingOpen] = useState<boolean>(false);
 const {
  isSupported: isPipSupported,
  isOpen: isPipOpen,
  pipWindow,
  openPip,
  closePip,
 } = useDocumentPip();

 const deck = useVocabStudyHubDeck({
  defaultSource,
  shouldLoadBundle: defaultOpenInline || isPipOpen || isInAppFloatingOpen,
 });
 const {
  bookmarkedGroups,
  totalBookmarkedLessons,
  allBookmarkedVocabCount,
  selectedBookmarkedLessons,
  selectedBookmarkedVocabCount,
  selectedBookmarkedTitle,
  isBookmarkedBundleLoaded,
  isBookmarkedBundlePending,
  sourceMode,
  itCorpus,
  itSelection,
  setItSelection,
  bookmarkedSelection,
  setBookmarkedSelection,
  anyLesson,
  activeBundle,
 } = deck;

 const handleLaunchPip = useCallback(async () => {
  if (isPipOpen) {
   return;
  }
  if (isPipSupported) {
   const win = await openPip({ width: 460, height: 420 });
   if (!win) {
    setIsInAppFloatingOpen(true);
   }
  } else {
   setIsInAppFloatingOpen(true);
  }
 }, [isPipOpen, isPipSupported, openPip]);

 const hasActiveVocab = activeBundle.vocabItems.length > 0;
 const isDeferredBookmarkedSummary =
  sourceMode === "bookmarked-lessons" &&
  selectedBookmarkedLessons.length > 0 &&
  !isBookmarkedBundleLoaded;
 const canLaunchPip = hasActiveVocab || isDeferredBookmarkedSummary;
 const isLoadingBookmarkedPip =
  sourceMode === "bookmarked-lessons" && isBookmarkedBundlePending && !hasActiveVocab;

 // A source without words to show says why in place of a deck summary, so no stale counts appear
 // under a new pick.
 const headingText =
  deck.status ||
  (isDeferredBookmarkedSummary
   ? `${selectedBookmarkedTitle} · ${selectedBookmarkedVocabCount} từ, ${selectedBookmarkedLessons.length} bài`
   : `${activeBundle.title} · ${activeBundle.vocabItems.length} từ, ${activeBundle.practiceItems.length} bài tập`);

 const bookmarkedSelectionLabel =
  bookmarkedSelection === "all"
   ? `Ôn tất cả (${totalBookmarkedLessons} bài · ${allBookmarkedVocabCount} từ)`
   : isDeferredBookmarkedSummary
     ? selectedBookmarkedTitle
     : activeBundle.title;

 const lessonLabels = useLessonLabels(deck);
 const selectedWordCount = hasActiveVocab
  ? activeBundle.vocabItems.length
  : isDeferredBookmarkedSummary
    ? selectedBookmarkedVocabCount
    : 0;
 const weakness = countVocabWeakness(activeBundle.vocabItems, weaknessMap);
 const selectionSummary =
  selectedWordCount > 0
   ? [
      tHub("summaryWords", { count: selectedWordCount }),
      weakness.weak > 0 ? tHub("summaryWeak", { count: weakness.weak }) : "",
      weakness.hard > 0 ? tHub("summaryHard", { count: weakness.hard }) : "",
     ]
      .filter(Boolean)
      .join(" · ")
   : tHub("summaryEmpty");
 const isPipActive = isPipOpen || isInAppFloatingOpen;
 const isLoadingInlineDeck =
  sourceMode === "bookmarked-lessons" &&
  isBookmarkedBundlePending &&
  selectedBookmarkedLessons.length > 0;
 const isDeckShown = !deck.status && (hasActiveVocab || !isLoadingInlineDeck);

 return (
  <section
   aria-labelledby="unified-vocab-hub-heading"
   className={cn(
    "grid w-full min-w-0 gap-3",
    !defaultOpenInline && "h-full",
    fillHeight && "lg:h-full lg:min-h-0 lg:grid-rows-[minmax(0,1fr)]",
   )}
  >
   {defaultOpenInline ? (
    <>
     <div
      className={cn(
       "grid min-w-0 gap-3 lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-5",
       fillHeight && "lg:min-h-0 lg:grid-rows-[minmax(0,1fr)]",
      )}
     >
      <UnifiedVocabStudyHubLessonPicker
       deck={deck}
       selectionTitle={
        sourceMode === "bookmarked-lessons" ? selectedBookmarkedTitle : activeBundle.title
       }
       selectedWordCount={selectedWordCount}
       isPipActive={isPipActive}
       canLaunchPip={canLaunchPip}
       onLaunchPip={handleLaunchPip}
      />

      <div className={cn("flex min-w-0 flex-col gap-3", fillHeight && "lg:min-h-0")}>
       {headerAction && !isDeckShown ? (
        <div className="flex justify-end">{headerAction}</div>
       ) : null}
       {deck.status ? (
        <Card variant="subtle" padding="md">
         <Typography variant="bodySmall" tone="muted">
          {deck.status}
         </Typography>
        </Card>
       ) : isLoadingInlineDeck && !hasActiveVocab ? (
        <AppLoading variant="section" />
       ) : (
        <UnifiedVocabStudyHubInlineFlow
         key={`${sourceMode}:${itSelection}:${anyLesson.checkedLessonIds.join(",")}`}
         headingId="unified-vocab-hub-heading"
         summary={selectionSummary}
         action={
          <div className="flex flex-wrap items-center gap-2">
           <Button
            type="button"
            size="toolbar"
            variant={isPipActive ? "active" : "outline"}
            disabled={!canLaunchPip}
            title={tHub("continueTitle")}
            onClick={handleLaunchPip}
           >
            <PictureInPicture2 />
            <span>{isPipActive ? tHub("learningInPip") : tHub("continue")}</span>
           </Button>
           {headerAction}
          </div>
         }
         isExternalOpen={isPipActive}
         fillHeight={fillHeight}
         activeBundle={activeBundle}
         emptyText={tHub(sourceMode === "custom-vault" ? "ownEmpty" : "emptySelection")}
         lessonLabels={lessonLabels}
         onReturnFromExternal={() => {
          if (isPipOpen) closePip();
          if (isInAppFloatingOpen) setIsInAppFloatingOpen(false);
         }}
        />
       )}
      </div>
     </div>
    </>
   ) : (
    <Card
     variant="section"
     padding="md"
     className="flex h-full min-w-0 flex-col justify-between gap-3"
    >
     {/* Top Block: Left Eyebrow + Right Source Selector + Middle Title */}
     <div className="grid min-w-0 gap-1.5">
      <div className="flex items-center justify-between gap-2">
       <span className="flex items-center gap-1.5 text-xs font-bold text-text-muted">
        <PictureInPicture2 className="size-3.5 text-primary" />
        <span>Học từ vựng & Bài tập PiP</span>
       </span>
       <VocabHubSourceSelect deck={deck} className="max-w-44 min-w-0 shrink-0" />
      </div>

      <Typography
       id="unified-vocab-hub-heading"
       as="h3"
       variant="body"
       weight="black"
       clamp="one"
       aria-live="polite"
      >
       {headingText}
      </Typography>
     </div>

     {/* Bottom Block: 1 Scope Select on Left + 1 Primary Button on Right */}
     <div className="flex items-center justify-between gap-2 border-t border-border-default/60 pt-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
       {sourceMode === "bookmarked-lessons" ? (
        <BookmarkedLessonScopeSelect
         bookmarkedGroups={bookmarkedGroups}
         bookmarkedSelection={bookmarkedSelection}
         setBookmarkedSelection={setBookmarkedSelection}
         bookmarkedSelectionLabel={bookmarkedSelectionLabel}
         totalBookmarkedLessons={totalBookmarkedLessons}
         allBookmarkedVocabCount={allBookmarkedVocabCount}
        />
       ) : null}

       {sourceMode === "it-quick" ? (
        <ItVocabScopeSelect
         itCorpus={itCorpus}
         itSelection={itSelection}
         setItSelection={setItSelection}
        />
       ) : null}

       {sourceMode === "lessons" ? <AnyLessonScopeSelect anyLesson={anyLesson} /> : null}

       <DeckRetryButton deck={deck} />

       {sourceMode === "custom-vault" ? <AddWordButton size="compact" variant="outline" /> : null}
      </div>

      <Button
       type="button"
       size="compact"
       variant={isPipActive ? "active" : "default"}
       disabled={!canLaunchPip}
       onClick={handleLaunchPip}
      >
       <PictureInPicture2 className="size-3.5" />
       <span>Mở PiP học ngay</span>
      </Button>
     </div>
    </Card>
   )}

   <VocabHubPipSurfaces
    pipWindow={isPipOpen ? pipWindow : null}
    isFloatingOpen={isInAppFloatingOpen}
    isLoading={isLoadingBookmarkedPip}
    deckKey={`${sourceMode}-${activeBundle.title}-${activeFlowMode}`}
    initialMode={activeFlowMode}
    activeBundle={activeBundle}
    onClosePip={closePip}
    onCloseFloating={() => setIsInAppFloatingOpen(false)}
   />
  </section>
 );
}

/** The deck studied in the Document PiP window, or in the in-app floating fallback. */
function VocabHubPipSurfaces({
 pipWindow,
 isFloatingOpen,
 isLoading,
 deckKey,
 initialMode,
 activeBundle,
 onClosePip,
 onCloseFloating,
}: {
 pipWindow: ReturnType<typeof useDocumentPip>["pipWindow"];
 isFloatingOpen: boolean;
 isLoading: boolean;
 deckKey: string;
 initialMode: UniversalPipMode;
 activeBundle: ReturnType<typeof useVocabStudyHubDeck>["activeBundle"];
 onClosePip: () => void;
 onCloseFloating: () => void;
}) {
 const loading = (
  <Card padding="md">
   <AppLoading variant="section" />
  </Card>
 );

 return (
  <>
   {pipWindow
    ? createPortal(
       isLoading ? (
        loading
       ) : (
        <UniversalAmbientPip
         key={`pip-${deckKey}`}
         initialMode={initialMode}
         lessonTitle={activeBundle.title}
         vocabItems={activeBundle.vocabItems}
         sentenceDictationItems={activeBundle.sentenceDictationItems}
         grammarItems={activeBundle.grammarItems}
         practiceItems={activeBundle.practiceItems}
         onClose={onClosePip}
         portalContainer={pipWindow.document.body}
        />
       ),
       pipWindow.document.body,
      )
    : null}

   {isFloatingOpen ? (
    isLoading ? (
     loading
    ) : (
     <UniversalAmbientPip
      key={`floating-${deckKey}`}
      initialMode={initialMode}
      lessonTitle={activeBundle.title}
      vocabItems={activeBundle.vocabItems}
      sentenceDictationItems={activeBundle.sentenceDictationItems}
      grammarItems={activeBundle.grammarItems}
      practiceItems={activeBundle.practiceItems}
      onClose={onCloseFloating}
      isFloatingInApp
     />
    )
   ) : null}
  </>
 );
}
