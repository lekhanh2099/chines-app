"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/display/typography";
import { Separator } from "@/components/ui/layout/separator";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import {
 AudioCueSequenceControls,
 AudioCueSequenceProvider,
} from "@/features/hanzihome/listening/AudioCueSequence";
import {
 AudioCueButton,
 LessonAudioPlayer,
} from "@/features/hanzihome/listening/LessonAudioPlayer";
import {
 splitTrailingTranslation,
 stripLeadingEmoji,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import {
 DeferredBlock,
 GlyphBudgetProvider,
 splitGlyphBudget,
 useGlyphBudget,
} from "@/features/reader/components/glyph-budget";
import { cn } from "@/lib/utils";
import { BusinessChineseBlockStandIn } from "./BusinessChineseBlockStandIn";
import { BusinessChineseExercise } from "./BusinessChineseExercise";
import type { BusinessChineseTextProps } from "./BusinessChineseGlyphText";
import { BusinessChineseTable } from "./BusinessChineseTable";
import { BusinessChineseText, SpeakableBusinessChineseText } from "./BusinessChineseText";
import { BusinessChineseTextBlock } from "./BusinessChineseTextBlock";
import { businessChineseBlocksText } from "./business-chinese-glyph-budget";
import {
 businessChineseVisibleBlocks,
 pairPracticeBlankAnswers,
 splitBusinessChineseGrammarExample,
 splitPipePhraseDrill,
} from "./business-chinese-study-utils";
import { isTextbookExercise } from "./textbook-exercises";

type LessonSection = TextbookLesson["sections"][number];

/** How the headings and paragraphs of a section are set. */
function blockTypography(
 category: LessonSection["category"],
 { type }: LessonSection["blocks"][number],
): Pick<BusinessChineseTextProps, "variant" | "weight" | "compactHanzi"> {
 const compactHanzi = category !== "text" && category !== "vocab";
 if (type === "subheading") {
  return {
   variant: category === "vocab" || category === "grammar" ? "sectionTitle" : "cardTitle",
   weight: "black",
   compactHanzi,
  };
 }
 return {
  variant:
   category === "vocab" || category === "grammar" || category === "practice" ? "body" : "bodySmall",
  weight: category === "grammar" ? "normal" : undefined,
  compactHanzi,
 };
}

export function BusinessChineseSection({
 section,
 displayMode,
 translations,
 canonicalVocabularyTableIds,
 vocabularyPreview,
 deferLayout = true,
}: {
 section: TextbookLesson["sections"][number];
 displayMode: LessonDisplayMode;
 translations: ReadonlyMap<string, string>;
 canonicalVocabularyTableIds: readonly string[];
 vocabularyPreview?: ReactNode;
 deferLayout?: boolean;
}) {
 const t = useTranslations("BusinessChinese");
 const visibleBlocks = businessChineseVisibleBlocks(section, canonicalVocabularyTableIds);
 const sectionDisplayMode: LessonDisplayMode =
  section.category === "vocab" ? { ...displayMode, revealMode: "always" } : displayMode;
 const learnerContent = section.category === "grammar" || section.category === "practice";
 const { pairedAnswers, consumedAnswerBlockIds } = pairPracticeBlankAnswers(
  section.category === "practice" ? visibleBlocks : [],
 );
 const isExercise = (block: LessonSection["blocks"][number]) =>
  section.category === "practice" && isTextbookExercise(block, pairedAnswers);
 const numberedPracticeItem = /^(?:[（(]\d+[）)]|[①-⑳]|\d+[.．、])/u;
 const blockGroups: TextbookLesson["sections"][number]["blocks"][] = [];
 for (const block of visibleBlocks) {
  if (consumedAnswerBlockIds.has(block.id)) continue;
  const current = blockGroups.at(-1);
  const first = current?.[0];
  if (
   section.category === "practice" &&
   current &&
   first?.type === "paragraph" &&
   numberedPracticeItem.test(first.text.trim()) &&
   !first.text.includes("→") &&
   block.type === "paragraph" &&
   !block.image &&
   !block.text.includes("→") &&
   !numberedPracticeItem.test(block.text.trim())
  ) {
   current.push(block);
  } else {
   blockGroups.push([block]);
  }
 }

 const glyphBudgets = splitGlyphBudget(
  useGlyphBudget(),
  blockGroups.map(businessChineseBlocksText),
 );

 const cueEntries = visibleBlocks.flatMap((block) =>
  block.audioCue ? [{ id: block.id, cue: block.audioCue }] : [],
 );

 return (
  <AudioCueSequenceProvider entries={cueEntries}>
   <section
    id={section.id}
    className={cn(
     "grid min-w-0 scroll-mt-3 gap-3",
     deferLayout && !section.audio && "content-auto",
    )}
   >
    {visibleBlocks.length > 0 &&
    !(section.category === "grammar" && visibleBlocks[0]?.type === "subheading") ? (
     <header>
      <SpeakableBusinessChineseText
       pronunciationId={`${section.id}:title`}
       text={stripLeadingEmoji(section.title)}
       displayMode={displayMode}
       variant="sectionTitle"
       weight="black"
       compactHanzi
       learnerContent={learnerContent}
       speakable={section.category !== "practice" && !section.audio}
      />
     </header>
    ) : null}
    {section.audio ? (
     <LessonAudioPlayer
      audio={section.audio}
      footer={cueEntries.length > 1 ? <AudioCueSequenceControls /> : undefined}
     />
    ) : null}
    <div className="grid min-w-0 gap-3">
     {vocabularyPreview}
     {blockGroups.map((blocks, groupIndex) => {
      const first = blocks[0];
      if (!first) return null;
      const previous = blockGroups[groupIndex - 1]?.[0];
      const grammarExample =
       section.category === "grammar" &&
       first.type === "paragraph" &&
       Boolean(
        splitBusinessChineseGrammarExample(splitTrailingTranslation(first.text).source).translation,
       );
      const previousGrammarExample =
       previous?.type === "paragraph" &&
       Boolean(
        splitBusinessChineseGrammarExample(splitTrailingTranslation(previous.text).source)
         .translation,
       );
      const content = blocks.map((block) => {
       if (block.image) {
        return (
         <figure key={block.id} id={block.id} className="grid min-w-0 gap-2">
          <Image
           src={block.image.src}
           alt={block.image.alt}
           width={block.image.width}
           height={block.image.height}
           unoptimized
           className="h-auto max-w-full"
          />
          {block.text ? (
           <Typography as="figcaption" variant="bodySmall" tone="muted">
            {block.text}
           </Typography>
          ) : null}
         </figure>
        );
       }
       if (block.type === "table") {
        return (
         <BusinessChineseTable
          key={block.id}
          block={block}
          displayMode={displayMode}
          vocabularyCards={section.category === "vocab"}
          learnerContent={learnerContent}
         />
        );
       }
       if (block.type === "subheading") {
        const subheadingNode = (
         <BusinessChineseTextBlock
          key={block.id}
          pronunciationId={block.id}
          text={block.text}
          translation={block.translation ?? translations.get(block.id)}
          displayMode={sectionDisplayMode}
          {...blockTypography(section.category, block)}
          grammar={section.category === "grammar"}
          practice={section.category === "practice"}
          speakable={section.category !== "practice" && !section.audio && !block.audioCue}
         />
        );
        if (!block.audioCue) return subheadingNode;
        return (
         <div
          key={block.id}
          data-audio-cue-target={block.id}
          className="flex min-w-0 scroll-mt-24 flex-wrap items-center justify-between gap-2"
         >
          <div className="min-w-0 flex-1">{subheadingNode}</div>
          <AudioCueButton cue={block.audioCue} sequenceId={block.id} />
         </div>
        );
       }
       if (isExercise(block)) {
        return (
         <BusinessChineseExercise
          key={block.id}
          block={block}
          displayMode={displayMode}
          pairedAnswer={pairedAnswers.get(block.id)}
          speakable={!section.audio && !block.audioCue}
         />
        );
       }
       const phrases = section.category === "practice" ? splitPipePhraseDrill(block.text) : [];
       if (phrases.length > 0) {
        return (
         <div
          key={block.id}
          id={block.id}
          data-textbook-block={block.id}
          className="grid min-w-0 scroll-mt-24 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
         >
          {phrases.map((phrase, index) => (
           <div
            key={`${index}:${phrase}`}
            className="flex min-w-0 items-center justify-between gap-2 border-b border-border-subtle py-1"
           >
            <BusinessChineseText
             pronunciationId={`${block.id}:phrase:${index}`}
             text={phrase}
             displayMode={displayMode}
             learnerContent
             speakable={!section.audio && !block.audioCue}
             variant="body"
            />
           </div>
          ))}
         </div>
        );
       }
       return (
        <BusinessChineseTextBlock
         key={learnerContent ? `${block.id}:${sectionDisplayMode.revealMode}` : block.id}
         pronunciationId={block.id}
         text={block.text}
         translation={block.translation ?? translations.get(block.id)}
         displayMode={sectionDisplayMode}
         {...blockTypography(section.category, block)}
         grammar={section.category === "grammar"}
         practice={section.category === "practice"}
         speakable={!section.audio && !block.audioCue}
        />
       );
      });
      return (
       <div key={first.id} className="grid min-w-0 gap-3">
        {section.category === "grammar" && first.text.trim().startsWith("Cách dùng:") ? (
         <Typography as="h3" variant="cardTitle" weight="semibold">
          {t("content.explanation")}
         </Typography>
        ) : null}
        {grammarExample && !previousGrammarExample && !previous?.text.trim().startsWith("Ví dụ") ? (
         <Typography as="h3" variant="cardTitle" weight="semibold">
          {t("content.examples")}
         </Typography>
        ) : null}
        <GlyphBudgetProvider value={glyphBudgets[groupIndex] ?? 0}>
         {first.image ? (
          content
         ) : (
          <DeferredBlock
           standIn={(observe) => (
            <div ref={observe} className="grid min-w-0 gap-3">
             {blocks.map((block) => (
              <BusinessChineseBlockStandIn
               key={block.id}
               block={block}
               exercise={isExercise(block)}
               translation={block.translation ?? translations.get(block.id)}
               displayMode={sectionDisplayMode}
               learnerContent={learnerContent}
               {...blockTypography(section.category, block)}
              />
             ))}
            </div>
           )}
          >
           {content}
          </DeferredBlock>
         )}
        </GlyphBudgetProvider>
        {grammarExample && groupIndex < blockGroups.length - 1 ? <Separator /> : null}
       </div>
      );
     })}
    </div>
   </section>
  </AudioCueSequenceProvider>
 );
}
