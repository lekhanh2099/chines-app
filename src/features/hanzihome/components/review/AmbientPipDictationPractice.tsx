"use client";

import { useEffect, useRef } from "react";
import { Eye, EyeOff, Pause, Play, Repeat, RotateCcw, Volume2 } from "lucide-react";
import { scrollAppContentToElement } from "@/components/layout/scroll/app-scroll";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { AnswerInput } from "@/components/ui/forms/answer-input";
import {
 HanziText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { formatDictationSpeed } from "@/features/dictation/dictation-workspace-utils";
import {
 SENTENCE_SEEK_SECONDS,
 formatPlaybackClock,
} from "@/features/hanzihome/practice/lesson-dictation/lesson-dictation-model";
import { getVocabDisplayMeaning, getVocabHanziCount } from "@/features/hanzihome/utils/vocab-item";
import { parsePartOfSpeech, parseWordClasses } from "@/features/hanzihome/utils/part-of-speech";
import { cn } from "@/lib/utils";
import type { AttemptResult } from "./pip-dictation-utils";
import type { AmbientPipDictationSession } from "./useAmbientPipDictationSession";

/** Audio transport buttons, hint toggle and recording progress bar above the input. */
function AmbientPipDictationTransportBar({
 session,
 isSentenceDictation,
 isMeaningMode,
 displayMeaning,
 hasHintContent,
}: {
 session: AmbientPipDictationSession;
 isSentenceDictation: boolean;
 isMeaningMode: boolean;
 displayMeaning: string;
 hasHintContent: boolean;
}) {
 const {
  dictationMode,
  isLooping,
  isPlaying,
  hasRecording,
  elapsedSec,
  durationSec,
  showHint,
  playCurrentAudio,
  playSecondaryAudio,
  handleTogglePlayback,
  handleSeekBack,
  handleSeekForward,
  handleToggleLoop,
  handleToggleHint,
 } = session;
 const recordingProgress =
  hasRecording && durationSec > 0 ? Math.min(1, Math.max(0, elapsedSec / durationSec)) : 0;
 const keepInputFocusOnMouseDown = (event: React.MouseEvent<HTMLButtonElement>) => {
  event.preventDefault();
 };

 return (
  <div className="grid gap-1.5">
   <div className="flex flex-wrap items-center justify-between gap-1.5">
    <div className="flex flex-wrap items-center gap-1">
     {!isMeaningMode ? (
      <Button
       type="button"
       variant={isPlaying ? "active" : "default"}
       size="compact"
       onMouseDown={keepInputFocusOnMouseDown}
       onClick={handleTogglePlayback}
       aria-label={isPlaying ? "Tạm dừng (Ctrl)" : "Phát (Ctrl)"}
       aria-pressed={isPlaying}
       title={isPlaying ? "Tạm dừng (Ctrl)" : "Phát (Ctrl)"}
      >
       {isPlaying ? (
        <Pause className="size-3.5" aria-hidden="true" />
       ) : (
        <Play className="size-3.5" aria-hidden="true" />
       )}
      </Button>
     ) : null}

     {hasRecording && !isMeaningMode ? (
      <>
       <Button
        type="button"
        variant="outline"
        size="compact"
        className="tabular-nums"
        onMouseDown={keepInputFocusOnMouseDown}
        onClick={handleSeekBack}
        aria-label={`Tua lùi ${SENTENCE_SEEK_SECONDS} giây (Alt+←)`}
        title={`Tua lùi ${SENTENCE_SEEK_SECONDS} giây (Alt+←)`}
       >
        {`−${SENTENCE_SEEK_SECONDS}s`}
       </Button>
       <Button
        type="button"
        variant="outline"
        size="compact"
        className="tabular-nums"
        onMouseDown={keepInputFocusOnMouseDown}
        onClick={handleSeekForward}
        aria-label={`Tua tới ${SENTENCE_SEEK_SECONDS} giây (Alt+→)`}
        title={`Tua tới ${SENTENCE_SEEK_SECONDS} giây (Alt+→)`}
       >
        {`+${SENTENCE_SEEK_SECONDS}s`}
       </Button>
      </>
     ) : null}

     <Button
      type="button"
      variant="outline"
      size="compact"
      onMouseDown={keepInputFocusOnMouseDown}
      onClick={playCurrentAudio}
      title={
       isMeaningMode
        ? "Nghe phát âm đáp án (Alt+R / Ctrl+R)"
        : dictationMode === "vi-to-zh"
          ? "Nghe nghĩa tiếng Việt (Alt+R / Ctrl+R)"
          : "Nghe lại từ đầu (Alt+R / Ctrl+R)"
      }
     >
      {isMeaningMode || dictationMode === "vi-to-zh" ? (
       <Volume2
        className={cn("size-3.5", dictationMode === "vi-to-zh" && "text-primary")}
        aria-hidden="true"
       />
      ) : (
       <RotateCcw className="size-3.5" aria-hidden="true" />
      )}
      <span>
       {isMeaningMode ? (
        <>Nghe đáp án</>
       ) : dictationMode === "vi-to-zh" ? (
        <>
         Nghe tiếng Việt
         <span className="hidden sm:inline"> (Ctrl+R)</span>
        </>
       ) : (
        <>
         Nghe lại<span className="hidden sm:inline"> (Ctrl+R)</span>
        </>
       )}
      </span>
     </Button>

     {!isMeaningMode ? (
      <Button
       type="button"
       variant={isLooping ? "active" : "ghost"}
       size="compact"
       onMouseDown={keepInputFocusOnMouseDown}
       onClick={handleToggleLoop}
       aria-label={isLooping ? "Tắt lặp lại (Alt+L)" : "Bật lặp lại (Alt+L)"}
       aria-pressed={isLooping}
       title={isLooping ? "Đang lặp lại (Alt+L)" : "Lặp lại câu hiện tại (Alt+L)"}
      >
       <Repeat className="size-3.5" aria-hidden="true" />
       <span className="hidden sm:inline">Lặp</span>
      </Button>
     ) : null}

     {!isMeaningMode && (!isSentenceDictation || displayMeaning) ? (
      <Button
       type="button"
       variant="ghost"
       size="compact"
       onMouseDown={keepInputFocusOnMouseDown}
       onClick={playSecondaryAudio}
       title={
        dictationMode === "vi-to-zh"
         ? "Nghe thêm phát âm tiếng Trung"
         : "Nghe thêm nghĩa tiếng Việt"
       }
       aria-label={
        dictationMode === "vi-to-zh"
         ? "Nghe thêm phát âm tiếng Trung"
         : "Nghe thêm nghĩa tiếng Việt"
       }
      >
       <span className="text-xs font-semibold">
        {dictationMode === "vi-to-zh" ? "🇨🇳 Trung" : "🇻🇳 Việt"}
       </span>
      </Button>
     ) : null}
    </div>

    {!isSentenceDictation || hasHintContent ? (
     <Button
      type="button"
      variant="ghost"
      size="compact"
      onMouseDown={keepInputFocusOnMouseDown}
      onClick={handleToggleHint}
      title={showHint ? "Ẩn gợi ý (Alt+H)" : "Hiện gợi ý (Alt+H)"}
      aria-label={showHint ? "Ẩn gợi ý nghĩa" : "Hiện gợi ý nghĩa"}
     >
      {showHint ? (
       <EyeOff className="size-3.5" aria-hidden="true" />
      ) : (
       <Eye className="size-3.5" aria-hidden="true" />
      )}
      <span>{showHint ? "Ẩn gợi ý" : "Gợi ý"}</span>
     </Button>
    ) : null}
   </div>

   {hasRecording && !isMeaningMode ? (
    <div className="flex items-center gap-2">
     <div
      role="progressbar"
      aria-label="Tiến độ đoạn ghi âm"
      aria-valuemin={0}
      aria-valuemax={Math.round(durationSec * 10) / 10}
      aria-valuenow={Math.round(elapsedSec * 10) / 10}
      className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted"
     >
      <div
       className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-75"
       style={{ width: `${recordingProgress * 100}%` }}
      />
     </div>
     <StudyInstructionText variant="caption" tone="muted" className="shrink-0 tabular-nums">
      {`${formatPlaybackClock(elapsedSec)} / ${formatPlaybackClock(durationSec)}`}
     </StudyInstructionText>
    </div>
   ) : null}
  </div>
 );
}

/** Active word: audio and hint controls, checked feedback, and a persistently mounted input. */
export function AmbientPipDictationPractice({
 session,
 isSentenceDictation = false,
}: {
 session: AmbientPipDictationSession;
 isSentenceDictation?: boolean;
}) {
 const {
  dictationMode,
  currentItem,
  currentIndex,
  answer,
  isChecked,
  attempt,
  hasRecording,
  showHint,
  inputRef,
  handleAnswerChange,
  handleCheck,
  handleNext,
 } = session;
 const isComposingRef = useRef(false);
 const displayMeaning = getVocabDisplayMeaning(currentItem);
 const isMeaningMode = !isSentenceDictation && dictationMode === "meaning-to-zh";
 const hasHintContent = Boolean(
  currentItem.pinyin || currentItem.meaning.hanviet || (!isMeaningMode && displayMeaning),
 );
 const hintPosTags = isSentenceDictation
  ? []
  : parseWordClasses(currentItem.pos.raw_cn, currentItem.pos.raw_vi);
 const hanziCount = getVocabHanziCount(currentItem);
 // How many characters to type, so 疯 and 疯狂 (both "điên") stay distinguishable by ear.
 const wordLength = hanziCount > 0 ? `${hanziCount} chữ Hán` : "chữ Hán";

 // A short window cannot show the prompt, the result and the input at once:
 // after checking, bring the input back into view so Enter has a visible target.
 useEffect(() => {
  if (isChecked) scrollAppContentToElement(inputRef.current, { block: "nearest" });
 }, [inputRef, isChecked]);

 const submitCurrent = () => {
  if (isChecked) {
   handleNext();
  } else {
   handleCheck();
  }
 };

 const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  if (isComposingRef.current) return;
  submitCurrent();
 };

 return (
  <div className="grid gap-2.5">
   {/* Once checked, the result repeats the meaning, so the prompt steps aside to save height. */}
   {isMeaningMode && !isChecked ? <MeaningPrompt session={session} /> : null}

   {/* Audio Transport & Hint Area */}
   <AmbientPipDictationTransportBar
    session={session}
    isSentenceDictation={isSentenceDictation}
    isMeaningMode={isMeaningMode}
    displayMeaning={displayMeaning}
    hasHintContent={hasHintContent}
   />

   {/* Hint Display (if toggled before checking) */}
   {showHint && !isChecked && hasHintContent && !isMeaningMode ? (
    <div className="max-h-24 overflow-y-auto rounded-lg border border-border-default/50 bg-bg-subtle p-2 text-center">
     <div className="flex flex-wrap items-center justify-center gap-2">
      {hintPosTags.map((tag) => (
       <Badge key={tag.key} variant={tag.tone.badge} size="sm" casing="natural">
        {tag.vi}
       </Badge>
      ))}
      {currentItem.pinyin ? (
       <StudyInstructionText tone="accent" weight="bold">
        {currentItem.pinyin}
       </StudyInstructionText>
      ) : null}
      {currentItem.meaning.hanviet ? (
       <>
        {currentItem.pinyin ? <StudyInstructionText tone="muted">·</StudyInstructionText> : null}
        <StudyInstructionText tone="secondary" weight="semibold">
         {`[${currentItem.meaning.hanviet}]`}
        </StudyInstructionText>
       </>
      ) : null}
      {displayMeaning ? (
       <>
        {currentItem.pinyin || currentItem.meaning.hanviet ? (
         <StudyInstructionText tone="muted">·</StudyInstructionText>
        ) : null}
        <StudyInstructionText tone="secondary" weight="semibold">
         {displayMeaning}
        </StudyInstructionText>
       </>
      ) : null}
     </div>
    </div>
   ) : null}

   {/* Checked Result Diff & Speed (rendered above the persistent input so mobile keyboards stay open) */}
   {isChecked && attempt !== null ? (
    <AmbientPipDictationResult session={session} isSentenceDictation={isSentenceDictation} />
   ) : null}

   {/* Persistent Input Form */}
   <form onSubmit={handleSubmit} className="grid gap-1.5">
    <AnswerInput
     ref={inputRef}
     value={answer}
     density="compact"
     surface="field"
     enterKeyHint={isChecked ? "next" : "done"}
     autoCapitalize="off"
     autoCorrect="off"
     spellCheck={false}
     aria-keyshortcuts="Enter Control Alt+KeyR Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown Alt+KeyL Alt+KeyH Control+ArrowLeft Control+ArrowRight"
     placeholder={
      isChecked
       ? "Bấm Enter để qua phần tiếp theo hoặc gõ để sửa..."
       : isSentenceDictation
         ? "Gõ câu tiếng Trung rồi bấm Enter..."
         : isMeaningMode
           ? `Nhìn nghĩa, gõ ${wordLength} rồi bấm Enter...`
           : dictationMode === "vi-to-zh"
             ? `Nghe nghĩa tiếng Việt, gõ ${wordLength}...`
             : "Gõ chữ Hán rồi bấm Enter..."
     }
     aria-label={
      isSentenceDictation
       ? `Gõ câu tiếng Trung số ${currentIndex + 1}`
       : `Gõ chữ Hán cho từ số ${currentIndex + 1}`
     }
     onCompositionStart={() => {
      isComposingRef.current = true;
     }}
     onCompositionEnd={() => {
      isComposingRef.current = false;
     }}
     onChange={(e) => handleAnswerChange(e.target.value)}
    />
    <StudyInstructionText variant="caption" tone="muted" className="hidden text-center sm:block">
     {isChecked
      ? "Enter sang tiếp · Gõ để sửa · Esc sửa lại · Ctrl phát/dừng"
      : isMeaningMode
        ? "Enter kiểm tra · Alt+H gợi ý · Ctrl/⌘ ←→ chuyển phần"
        : hasRecording
          ? "Ctrl phát/dừng · Alt+R nghe lại · Alt+←→ tua 2s · Alt+L lặp · Enter kiểm tra"
          : dictationMode === "vi-to-zh"
            ? "Ctrl phát/dừng · Alt+R nghe tiếng Việt · Alt+L lặp · Enter kiểm tra"
            : "Ctrl phát/dừng · Alt+R nghe lại · Alt+L lặp · Enter kiểm tra"}
    </StudyInstructionText>
   </form>
  </div>
 );
}

/** Meaning-mode prompt: part-of-speech pills, the meaning, and the pinyin + Hán Việt hint. */
function MeaningPrompt({ session }: { session: AmbientPipDictationSession }) {
 const { currentItem, showHint, isChecked } = session;
 const displayMeaning = getVocabDisplayMeaning(currentItem);
 const posTags = parsePartOfSpeech(currentItem.pos.raw_cn, currentItem.pos.raw_vi);
 const showReading = showHint && !isChecked;
 return (
  <div className="grid justify-items-center gap-1 rounded-xl border border-border-default/60 bg-bg-subtle px-3 py-2 text-center">
   {posTags.length > 0 ? (
    <div className="flex flex-wrap justify-center gap-1.5">
     {posTags.map((tag) => (
      <Badge key={tag.key} variant={tag.tone.badge} size="sm" casing="natural">
       {tag.cn ? <span lang="zh-Hans">{tag.cn}</span> : null}
       <span>{tag.vi}</span>
      </Badge>
     ))}
    </div>
   ) : null}
   <StudyInstructionText
    as="p"
    variant="sectionTitle"
    tone="default"
    weight="black"
    wrapping="breakWords"
   >
    {displayMeaning || "(Chưa có nghĩa)"}
   </StudyInstructionText>
   {showReading && (currentItem.pinyin || currentItem.meaning.hanviet) ? (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
     {currentItem.pinyin ? (
      <StudyInstructionText tone="accent" weight="bold">
       {currentItem.pinyin}
      </StudyInstructionText>
     ) : null}
     {currentItem.pinyin && currentItem.meaning.hanviet ? (
      <StudyInstructionText tone="muted">·</StudyInstructionText>
     ) : null}
     {currentItem.meaning.hanviet ? (
      <StudyInstructionText tone="purple" weight="bold" tracking="subtle" transform="uppercase">
       {currentItem.meaning.hanviet}
      </StudyInstructionText>
     ) : null}
    </div>
   ) : null}
  </div>
 );
}

/**
 * Word answer per character, by text colour only: right characters green, wrong ones red with the
 * correct character under them.
 */
function AmbientPipWordDiff({ diff }: { diff: AttemptResult["diff"] }) {
 return (
  <>
   {diff.map((token, idx) => {
    const isMatch = token.kind === "match";
    const typed = token.kind === "missing" ? "＿" : token.value;
    const correct = token.kind === "extra" ? "" : (token.expected ?? "");
    return (
     <span
      key={`${idx}-${token.kind}-${token.value}`}
      className="inline-grid justify-items-center leading-none"
      title={isMatch ? undefined : correct ? `Đúng là ${correct}` : "Thừa chữ này"}
     >
      <span
       className={cn(
        "font-hanzi text-3xl font-black",
        isMatch ? "text-success-text" : "text-danger-text",
        token.kind === "extra" && "line-through opacity-75",
       )}
      >
       {typed}
      </span>
      {/* Every column keeps the second line so right and wrong characters stay level. */}
      <span
       className={cn("font-hanzi text-base font-bold text-success-text", isMatch && "invisible")}
       aria-hidden={isMatch}
      >
       {correct || "\u00a0"}
      </span>
     </span>
    );
   })}
  </>
 );
}

/** Checked attempt: hero Hanzi or character diff, score / speed badges and the correct answer. */
function AmbientPipDictationResult({
 session,
 isSentenceDictation = false,
}: {
 session: AmbientPipDictationSession;
 isSentenceDictation?: boolean;
}) {
 const { attempt, currentItem } = session;
 if (attempt === null) return null;
 const speed = formatDictationSpeed(attempt.responseMs, currentItem.hanzi.length);
 const displayMeaning = getVocabDisplayMeaning(currentItem);
 return (
  <div className="grid gap-2 rounded-xl border border-border-default/60 bg-bg-subtle p-3 text-center">
   {/* Large Hero Hanzi for recognition / visual imprint */}
   <div
    className={cn(
     "flex flex-wrap items-center justify-center py-1",
     isSentenceDictation ? "max-h-32 gap-0.5 overflow-y-auto leading-relaxed" : "gap-1.5",
    )}
   >
    {attempt.score === 100 ? (
     <HanziText
      as="h2"
      size={isSentenceDictation ? "large" : "review"}
      weight="black"
      tone="success"
      leading={isSentenceDictation ? "relaxed" : "none"}
     >
      {currentItem.hanzi}
     </HanziText>
    ) : !isSentenceDictation ? (
     <AmbientPipWordDiff diff={attempt.diff} />
    ) : (
     attempt.diff.map((token, idx) => (
      <span
       key={`${idx}-${token.kind}-${token.value}`}
       className={cn(
        "font-hanzi font-black",
        isSentenceDictation ? "text-lg leading-relaxed" : "text-3xl",
        token.kind === "match" && "text-success-text",
        token.kind === "missing" && "line-through opacity-75 text-warning-text",
        (token.kind === "extra" || token.kind === "replace" || token.kind === "transpose") &&
         "text-danger-text",
       )}
      >
       {token.kind === "missing" ? `(${token.expected})` : token.value}
      </span>
     ))
    )}
   </div>

   {/* Score and Speed Badges */}
   <div className="flex items-center justify-center gap-2">
    <Badge
     variant={attempt.score === 100 ? "success" : attempt.score >= 70 ? "warning" : "danger"}
     casing="natural"
    >
     {attempt.score}%
    </Badge>
    {speed ? (
     <Badge casing="natural">
      <span aria-hidden="true">⚡</span>
      <span>{speed.durationSeconds}s</span>
      <span>·</span>
      <span>{speed.cpm} CPM</span>
     </Badge>
    ) : null}
   </div>

   {/* Correct Pinyin & Meaning */}
   {attempt.score < 100 || currentItem.pinyin || currentItem.meaning.hanviet || displayMeaning ? (
    <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs">
     {attempt.score < 100 ? (
      <HanziText
       as="span"
       size={isSentenceDictation ? "inherit" : "large"}
       weight="black"
       tone="accent"
      >
       {currentItem.hanzi}
      </HanziText>
     ) : null}
     {currentItem.pinyin ? (
      <StudyInstructionText tone="accent" weight="bold">
       {currentItem.pinyin}
      </StudyInstructionText>
     ) : null}
     {currentItem.meaning.hanviet ? (
      <>
       <StudyInstructionText tone="muted">·</StudyInstructionText>
       <StudyInstructionText tone="secondary" weight="bold">
        {`[${currentItem.meaning.hanviet}]`}
       </StudyInstructionText>
      </>
     ) : null}
     {displayMeaning ? (
      <>
       {attempt.score < 100 || currentItem.pinyin || currentItem.meaning.hanviet ? (
        <StudyInstructionText tone="muted">·</StudyInstructionText>
       ) : null}
       <StudyInstructionText tone="secondary" weight="semibold">
        {displayMeaning}
       </StudyInstructionText>
      </>
     ) : null}
    </div>
   ) : null}
  </div>
 );
}
