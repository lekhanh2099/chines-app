"use client";

import { useEffect, useRef } from "react";
import { Eye, EyeOff, Volume2 } from "lucide-react";
import { scrollAppContentToElement } from "@/components/layout/scroll/app-scroll";
import { Button } from "@/components/ui/actions/button";
import { Badge } from "@/components/ui/display/badge";
import { Input } from "@/components/ui/forms/input";
import {
 HanziText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { formatDictationSpeed } from "@/features/dictation/dictation-workspace-utils";
import { getVocabDisplayMeaning } from "@/features/hanzihome/utils/vocab-item";
import { parsePartOfSpeech } from "@/features/hanzihome/utils/part-of-speech";
import { cn } from "@/lib/utils";
import type { AmbientPipDictationSession } from "./useAmbientPipDictationSession";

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
  showHint,
  inputRef,
  playCurrentAudio,
  playSecondaryAudio,
  handleToggleHint,
  handleAnswerChange,
  handleCheck,
  handleNext,
  handleEditAgain,
 } = session;
 const isComposingRef = useRef(false);
 const displayMeaning = getVocabDisplayMeaning(currentItem);
 const isMeaningMode = !isSentenceDictation && dictationMode === "meaning-to-zh";
 const hasHintContent = Boolean(
  currentItem.pinyin || currentItem.meaning.hanviet || (!isMeaningMode && displayMeaning),
 );

 // A short window cannot show the prompt, the result and the input at once:
 // after checking, bring the input back into view so Enter has a visible target.
 useEffect(() => {
  if (isChecked) scrollAppContentToElement(inputRef.current, { block: "nearest" });
 }, [inputRef, isChecked]);

 const keepInputFocusOnMouseDown = (event: React.MouseEvent<HTMLButtonElement>) => {
  event.preventDefault();
 };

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

 const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
  if (event.nativeEvent.isComposing || isComposingRef.current) return;
  if (event.key === "Escape" && isChecked) {
   event.preventDefault();
   handleEditAgain();
   return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "r") {
   event.preventDefault();
   playCurrentAudio();
  }
 };

 return (
  <div className="grid gap-2.5">
   {/* Once checked, the result repeats the meaning, so the prompt steps aside to save height. */}
   {isMeaningMode && !isChecked ? <MeaningPrompt session={session} /> : null}

   {/* Audio Play Trigger & Hint Area */}
   <div className="flex items-center justify-between gap-2">
    <div className="flex items-center gap-1.5">
     <Button
      type="button"
      variant="outline"
      size="compact"
      onMouseDown={keepInputFocusOnMouseDown}
      onClick={playCurrentAudio}
      title={
       isMeaningMode
        ? "Nghe phát âm đáp án (Ctrl+R)"
        : dictationMode === "vi-to-zh"
          ? "Nghe nghĩa tiếng Việt (Ctrl+R)"
          : "Nghe phát âm tiếng Trung (Ctrl+R)"
      }
     >
      <Volume2 className={cn("size-3.5", dictationMode === "vi-to-zh" && "text-primary")} />
      <span>
       {isMeaningMode ? (
        <>Nghe đáp án</>
       ) : dictationMode === "vi-to-zh" ? (
        <>
         Nghe tiếng Việt<span className="hidden sm:inline"> (Ctrl+R)</span>
        </>
       ) : (
        <>
         Nghe lại<span className="hidden sm:inline"> (Ctrl+R)</span>
        </>
       )}
      </span>
     </Button>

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
      aria-label={showHint ? "Ẩn gợi ý nghĩa" : "Hiện gợi ý nghĩa"}
     >
      {showHint ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      <span>{showHint ? "Ẩn gợi ý" : "Gợi ý"}</span>
     </Button>
    ) : null}
   </div>

   {/* Hint Display (if toggled before checking) */}
   {showHint && !isChecked && hasHintContent && !isMeaningMode ? (
    <div className="max-h-24 overflow-y-auto rounded-lg border border-border-default/50 bg-bg-subtle p-2 text-center">
     <div className="flex flex-wrap items-center justify-center gap-2">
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
    <Input
     ref={inputRef}
     type="text"
     value={answer}
     density="compact"
     surface="field"
     enterKeyHint={isChecked ? "next" : "done"}
     autoCapitalize="off"
     autoCorrect="off"
     spellCheck={false}
     placeholder={
      isChecked
       ? "Bấm Enter để qua phần tiếp theo hoặc gõ để sửa..."
       : isSentenceDictation
         ? "Gõ câu tiếng Trung rồi bấm Enter..."
         : isMeaningMode
           ? "Nhìn nghĩa, gõ chữ Hán rồi bấm Enter..."
           : dictationMode === "vi-to-zh"
             ? "Nghe nghĩa tiếng Việt, gõ chữ Hán..."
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
     onKeyDown={handleKeyDown}
    />
    <StudyInstructionText variant="caption" tone="muted" className="hidden text-center sm:block">
     {isChecked
      ? "Enter để sang phần tiếp theo · Gõ tiếp để sửa lại · Esc để sửa"
      : isMeaningMode
        ? "Bấm Enter để kiểm tra · Gợi ý hiện pinyin + Hán Việt"
        : dictationMode === "vi-to-zh"
          ? "Bấm Enter để kiểm tra · Ctrl+R nghe tiếng Việt"
          : "Bấm Enter để kiểm tra · Ctrl+R để nghe lại"}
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
