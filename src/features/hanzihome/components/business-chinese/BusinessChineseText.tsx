"use client";

import { Typography } from "@/components/ui/display/typography";
import {
 containsHanziText,
 getHanziTypographyStyle,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { ReaderHanziLine } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { useDeferredGlyphs } from "@/features/reader/components/glyph-budget";
import {
 BusinessChineseGlyphText,
 BusinessChineseTextHeading,
 businessChineseTextDisplay,
 PracticeBlank,
 practiceBlankPattern,
 type BusinessChineseTextProps,
} from "./BusinessChineseGlyphText";
import { isChineseOnlyText } from "./business-chinese-study-utils";

/** Lesson text. Its Hanzi become interactive once the learner comes near them (`glyph-budget`). */
export function BusinessChineseText(props: BusinessChineseTextProps) {
 return containsHanziText(props.text) ? (
  <DeferredBusinessChineseText {...props} />
 ) : (
  <BusinessChinesePlainText {...props} />
 );
}

function DeferredBusinessChineseText(props: BusinessChineseTextProps) {
 const { near, observe } = useDeferredGlyphs();
 return near ? (
  <BusinessChineseGlyphText {...props} />
 ) : (
  <BusinessChinesePlainText {...props} observe={observe} />
 );
}

/** The same text and typography as `BusinessChineseGlyphText`, without per-character elements. */
function BusinessChinesePlainText({
 text,
 displayMode: propDisplayMode,
 sourcePinyin,
 variant = "bodySmall",
 weight,
 compactHanzi = false,
 learnerContent = false,
 observe,
}: BusinessChineseTextProps & Partial<Pick<ReturnType<typeof useDeferredGlyphs>, "observe">>) {
 const { displayMode, showPinyin } = businessChineseTextDisplay({
  displayMode: propDisplayMode,
  sourcePinyin,
  variant,
  compactHanzi,
  learnerContent,
 });
 const hasHanzi = containsHanziText(text);
 const hasBlanks = learnerContent && practiceBlankPattern.test(text);

 if (hasHanzi && !hasBlanks && isChineseOnlyText(text)) {
  return (
   <BusinessChineseTextHeading text={text} variant={variant} learnerContent={learnerContent}>
    <div className="grid min-w-0 gap-1">
     <ReaderHanziLine displayMode={displayMode}>
      <span ref={observe}>{text}</span>
     </ReaderHanziLine>
    </div>
   </BusinessChineseTextHeading>
  );
 }

 const hanziStyle = getHanziTypographyStyle(displayMode, {
  size: learnerContent ? undefined : "inherit",
 });
 const runs = text.split(hasBlanks ? /([_＿]{3,}|\p{Script=Han}+)/u : /(\p{Script=Han}+)/u);
 return (
  <Typography
   as={learnerContent ? undefined : "div"}
   variant={variant}
   weight={weight}
   leading={hasHanzi && showPinyin ? "learner" : "inherit"}
   wrapping="preWrap"
  >
   <span ref={observe}>
    {runs.map((run, index) =>
     index % 2 === 0 ? (
      run
     ) : practiceBlankPattern.test(run) ? (
      <PracticeBlank key={index} />
     ) : (
      <span key={index} lang="zh-CN" style={hanziStyle}>
       {run}
      </span>
     ),
    )}
   </span>
  </Typography>
 );
}

export function SpeakableBusinessChineseText({
 speakable = true,
 ...props
}: BusinessChineseTextProps) {
 return (
  <div id={props.pronunciationId} className="min-w-0 scroll-mt-24">
   <BusinessChineseText speakable={speakable} {...props} />
  </div>
 );
}
