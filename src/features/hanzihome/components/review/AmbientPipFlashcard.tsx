"use client";

import {
 useCallback,
 useContext,
 useEffect,
 useMemo,
 useRef,
 useState,
 type ReactNode,
} from "react";
import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { Play, Pause, Shuffle, X, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Card } from "@/components/ui/layout/card";
import { StudyInstructionText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import {
 FastSpeechSuspendedContext,
 prefetchMandarinAudio,
 useFastMandarinSpeech,
} from "@/features/hanzihome/hooks/useFastMandarinSpeech";
import type { HanziHomeVocabItem } from "@/features/hanzihome/types";
import { vocabItemToSave } from "@/features/hanzihome/utils/vocab-item";

import { AmbientPipFlashcardFooter } from "./AmbientPipFlashcardFooter";
import { AmbientPipFlashcardSurface } from "./AmbientPipFlashcardSurface";
import { shuffledPipDictationIndices } from "./pip-dictation-utils";
import { usePipAutoAdvance } from "./usePipAutoAdvance";

type AmbientPipFlashcardProps = {
 readonly items: readonly HanziHomeVocabItem[];
 readonly lessonTitle?: string;
 readonly onClose?: () => void;
 readonly isFloatingInApp?: boolean;
 readonly isInline?: boolean;
 readonly extraHeaderActions?: ReactNode;
};

const INTERVAL_OPTIONS: readonly number[] = [10, 15, 30, 60];

function AmbientPipFlashcardHeader({
 currentIndex,
 totalCount,
 lessonTitle,
 isInline,
 extraHeaderActions,
 canShuffle,
 isShuffled,
 onToggleShuffle,
 isAutoSpeak,
 onToggleAutoSpeak,
 isAutoPlay,
 onToggleAuto,
 onClose,
}: {
 currentIndex: number;
 totalCount: number;
 lessonTitle: string;
 isInline: boolean;
 extraHeaderActions?: ReactNode;
 canShuffle: boolean;
 isShuffled: boolean;
 onToggleShuffle: () => void;
 isAutoSpeak: boolean;
 onToggleAutoSpeak: () => void;
 isAutoPlay: boolean;
 onToggleAuto: () => void;
 onClose?: () => void;
}) {
 return (
  <div className="border-b border-border-default/40 bg-surface-muted/30 px-3 py-1.5">
   <div className="flex items-center justify-between gap-2">
    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
     <Badge variant="accent" size="sm" casing="natural" className="shrink-0">
      {`${currentIndex + 1}/${totalCount}`}
     </Badge>
     <StudyInstructionText
      tone="secondary"
      weight="bold"
      clamp="one"
      className={isInline ? "hidden sm:block" : undefined}
     >
      {lessonTitle}
     </StudyInstructionText>
    </div>

    <div className="flex shrink-0 items-center gap-1">
     {extraHeaderActions}

     {canShuffle ? (
      <Button
       type="button"
       variant={isShuffled ? "active" : "ghost"}
       size="toolbar"
       onClick={onToggleShuffle}
       title={isShuffled ? "Đang xáo trộn (Bấm để theo thứ tự sách)" : "Xáo trộn thẻ (Ngẫu nhiên)"}
       aria-label={isShuffled ? "Tắt xáo trộn thẻ" : "Bật xáo trộn thẻ"}
       aria-pressed={isShuffled}
      >
       <Shuffle className="size-3.5" />
      </Button>
     ) : null}

     <Button
      type="button"
      variant="ghost"
      size="toolbar"
      onClick={onToggleAutoSpeak}
      aria-label={isAutoSpeak ? "Tắt tự động đọc từ" : "Bật tự động đọc từ"}
     >
      {isAutoSpeak ? (
       <Volume2 className="size-3.5 text-primary" />
      ) : (
       <VolumeX className="size-3.5" />
      )}
     </Button>

     <Button
      type="button"
      variant="ghost"
      size="toolbar"
      onClick={onToggleAuto}
      aria-label={isAutoPlay ? "Tạm dừng lướt tự động" : "Tiếp tục lướt tự động"}
     >
      {isAutoPlay ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
     </Button>

     {onClose ? (
      <Button
       type="button"
       variant="ghost"
       size="toolbar"
       onClick={onClose}
       aria-label="Đóng cửa sổ nổi"
      >
       <X className="size-3.5" />
      </Button>
     ) : null}
    </div>
   </div>
  </div>
 );
}

export function AmbientPipFlashcard({
 items,
 lessonTitle = "Ôn tập nhận diện",
 onClose,
 isFloatingInApp = false,
 isInline = false,
 extraHeaderActions,
}: AmbientPipFlashcardProps) {
 const [currentIndex, setCurrentIndex] = useState(0);
 const [shuffledIndices, setShuffledIndices] = useState<readonly number[] | null>(null);
 const [transitionDirection, setTransitionDirection] = useState(0);
 const [isFlipped, setIsFlipped] = useState(false);
 const [isAutoPlay, setIsAutoPlay] = useState(true);
 const [isAutoSpeak, setIsAutoSpeak] = useState(true);
 const [intervalSeconds, setIntervalSeconds] = useState<number>(15);
 const rootRef = useRef<HTMLDivElement>(null);

 const { speak, stop } = useFastMandarinSpeech();

 const isShuffled = shuffledIndices !== null && shuffledIndices.length === items.length;
 const orderedItems = useMemo<readonly HanziHomeVocabItem[]>(
  () =>
   isShuffled && shuffledIndices ? shuffledIndices.map((idx) => items[idx] ?? items[0]) : items,
  [isShuffled, items, shuffledIndices],
 );
 const totalCount = orderedItems.length;
 const session = useOptionalClientSession();
 const userId = session?.userId;
 const suspended = useContext(FastSpeechSuspendedContext);
 const deckKey =
  isInline && userId && items[0] ? `flashcard:v1:${userId}:${items[0].id}:${lessonTitle}` : "";
 const [loadedDeck, setLoadedDeck] = useState("");
 const ready = !isInline || !session || (session.isResolved && deckKey === loadedDeck);
 useEffect(() => {
  if (!deckKey || deckKey === loadedDeck) return;
  const frame = window.requestAnimationFrame(() => {
   let index = 0;
   try {
    const saved = window.localStorage.getItem(deckKey);
    index = Math.max(
     0,
     items.findIndex((item) => item.id === saved),
    );
   } catch {
    // The first card is still usable without storage.
   }
   setCurrentIndex(index);
   setLoadedDeck(deckKey);
  });
  return () => window.cancelAnimationFrame(frame);
 }, [deckKey, items, loadedDeck]);
 const { remainingSeconds, resetRemaining, speakTracked, stopTracked } = usePipAutoAdvance({
  enabled: ready && isAutoPlay && totalCount > 1,
  intervalSeconds,
  speak,
  stop,
  onAdvance: () => handleNext(),
  onHalfway: () => setIsFlipped(true),
 });
 const currentItem = orderedItems[currentIndex] ?? orderedItems[0];
 useEffect(() => {
  if (!deckKey || !ready || suspended || isShuffled || !currentItem) return;
  try {
   window.localStorage.setItem(deckKey, currentItem.id);
  } catch {
   // Keep navigation working even when the device is full.
  }
 }, [currentItem, deckKey, isShuffled, ready, suspended]);

 const handleNext = useCallback(() => {
  if (totalCount === 0) return;
  setTransitionDirection(1);
  setCurrentIndex((prev) => (prev + 1) % totalCount);
  setIsFlipped(false);
  resetRemaining(intervalSeconds);
 }, [totalCount, intervalSeconds, resetRemaining]);

 const handlePrev = useCallback(() => {
  if (totalCount === 0) return;
  setTransitionDirection(-1);
  setCurrentIndex((prev) => (prev - 1 + totalCount) % totalCount);
  setIsFlipped(false);
  resetRemaining(intervalSeconds);
 }, [totalCount, intervalSeconds, resetRemaining]);

 const handleReplayAudio = useCallback(() => {
  if (!currentItem?.hanzi) return;
  const exampleZh = currentItem.examples[0]?.zh;
  const segments = exampleZh ? [currentItem.hanzi, exampleZh] : [currentItem.hanzi];
  speakTracked(segments);
 }, [currentItem, speakTracked]);

 const handleToggleFlip = useCallback(() => {
  setIsFlipped((prev) => !prev);
 }, []);

 const handleToggleAuto = useCallback(() => {
  setIsAutoPlay((prev) => !prev);
 }, []);

 const handleToggleAutoSpeak = useCallback(() => {
  setIsAutoSpeak((prev) => !prev);
 }, []);

 const handleToggleShuffle = useCallback(() => {
  if (items.length <= 1) return;
  setShuffledIndices((prev) =>
   prev !== null && prev.length === items.length ? null : shuffledPipDictationIndices(items.length),
  );
  setTransitionDirection(0);
  setCurrentIndex(0);
  setIsFlipped(false);
  resetRemaining(intervalSeconds);
 }, [intervalSeconds, items.length, resetRemaining]);

 const handleCycleInterval = useCallback(() => {
  const idx = INTERVAL_OPTIONS.indexOf(intervalSeconds);
  const nextIdx = idx >= 0 && idx < INTERVAL_OPTIONS.length - 1 ? idx + 1 : 0;
  const nextSec = INTERVAL_OPTIONS[nextIdx] ?? 15;
  setIntervalSeconds(nextSec);
  resetRemaining(nextSec);
 }, [intervalSeconds, resetRemaining]);

 // The texts and not the item, which an edit of the reading or the meaning replaces.
 const currentHanzi = currentItem?.hanzi;
 const currentExample = currentItem?.examples[0]?.zh;
 useEffect(() => {
  if (ready && isAutoSpeak && currentHanzi) {
   speakTracked(currentExample ? [currentHanzi, currentExample] : [currentHanzi]);
  }
 }, [currentExample, currentHanzi, currentIndex, isAutoSpeak, ready, speakTracked]);

 // Proactive background prefetch for next card's audio
 useEffect(() => {
  if (!ready || suspended || totalCount === 0) return;
  const nextItem = orderedItems[(currentIndex + 1) % totalCount];
  if (nextItem) {
   prefetchMandarinAudio([nextItem.hanzi, nextItem.examples[0]?.zh]);
  }
 }, [currentIndex, orderedItems, ready, suspended, totalCount]);

 useEffect(() => {
  return () => {
   stopTracked();
  };
 }, [stopTracked]);

 // Desktop keyboard shortcuts: Space/Enter flip, Left/Right navigate, R replay audio, P toggle auto-play
 useEffect(() => {
  const targetWindow = rootRef.current?.ownerDocument.defaultView;
  if (!targetWindow) return;

  const handleKeyDown = (event: KeyboardEvent) => {
   if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
   if (
    event.target instanceof targetWindow.HTMLInputElement ||
    event.target instanceof targetWindow.HTMLTextAreaElement ||
    event.target instanceof targetWindow.HTMLSelectElement ||
    (event.target instanceof targetWindow.HTMLElement && event.target.isContentEditable)
   ) {
    return;
   }

   if (event.key === "ArrowRight") {
    event.preventDefault();
    handleNext();
    return;
   }
   if (event.key === "ArrowLeft") {
    event.preventDefault();
    handlePrev();
    return;
   }
   if (event.key === " " || event.key === "Spacebar") {
    if (
     event.target instanceof targetWindow.HTMLButtonElement ||
     event.target instanceof targetWindow.HTMLAnchorElement
    ) {
     return;
    }
    event.preventDefault();
    handleToggleFlip();
    return;
   }
   if (event.key.toLowerCase() === "r") {
    event.preventDefault();
    handleReplayAudio();
    return;
   }
   if (event.key.toLowerCase() === "p") {
    event.preventDefault();
    handleToggleAuto();
    return;
   }
   if (event.key.toLowerCase() === "s") {
    event.preventDefault();
    handleToggleShuffle();
   }
  };

  targetWindow.addEventListener("keydown", handleKeyDown);
  return () => targetWindow.removeEventListener("keydown", handleKeyDown);
 }, [
  handleNext,
  handlePrev,
  handleReplayAudio,
  handleToggleAuto,
  handleToggleFlip,
  handleToggleShuffle,
 ]);

 if (!currentItem) {
  return null;
 }

 const progressPercent = Math.max(0, Math.min(100, (remainingSeconds / intervalSeconds) * 100));

 const content = (
  <>
   {/* Window Title & Progress Bar */}
   <AmbientPipFlashcardHeader
    currentIndex={currentIndex}
    totalCount={totalCount}
    lessonTitle={lessonTitle}
    isInline={isInline}
    extraHeaderActions={extraHeaderActions}
    canShuffle={items.length > 1}
    isShuffled={isShuffled}
    onToggleShuffle={handleToggleShuffle}
    isAutoSpeak={isAutoSpeak}
    onToggleAutoSpeak={handleToggleAutoSpeak}
    isAutoPlay={isAutoPlay}
    onToggleAuto={handleToggleAuto}
    onClose={onClose}
   />

   {/* Timer progress bar */}
   <div className="h-0.5 w-full overflow-hidden bg-border-default/30" aria-hidden="true">
    <div
     className="h-full bg-primary transition-all duration-1000 ease-linear"
     style={{
      inlineSize: `${progressPercent}%`,
      opacity: isAutoPlay ? 1 : 0.4,
     }}
    />
   </div>

   {/* Card Interactive Surface */}
   <AmbientPipFlashcardSurface
    currentItem={currentItem}
    isFlipped={isFlipped}
    transitionDirection={transitionDirection}
    onToggleFlip={handleToggleFlip}
    onPrev={handlePrev}
    onNext={handleNext}
    speakTracked={speakTracked}
   />

   {/* Bottom Navigation Toolbar */}
   <AmbientPipFlashcardFooter
    handlePrev={handlePrev}
    handleToggleFlip={handleToggleFlip}
    handleNext={handleNext}
    word={{ ...vocabItemToSave(currentItem), note: lessonTitle }}
    handleCycleInterval={handleCycleInterval}
    intervalSeconds={intervalSeconds}
   />
  </>
 );

 if (isFloatingInApp) {
  return (
   <Card
    ref={rootRef}
    variant="elevated"
    padding="none"
    className="fixed bottom-5 right-5 z-50 flex h-72 w-92 max-w-[calc(100vw-2.5rem)] flex-col justify-between overflow-hidden select-none"
   >
    {content}
   </Card>
  );
 }

 if (isInline) {
  return (
   <div
    ref={rootRef}
    className="flex min-h-72 w-full flex-col justify-between overflow-hidden rounded-xl border border-border-default/60 bg-surface select-none sm:h-96"
   >
    {content}
   </div>
  );
 }

 return (
  <div
   ref={rootRef}
   className="flex h-screen w-screen flex-col justify-between overflow-hidden select-none bg-surface"
  >
   {content}
  </div>
 );
}
