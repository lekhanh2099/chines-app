"use client";

import { Badge } from "@/components/ui/display/badge";
import { Typography } from "@/components/ui/display/typography";
import { Card } from "@/components/ui/layout/card";
import { TranslationText } from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import type { LessonDisplayMode } from "@/features/hanzihome/components/lesson-overview/types";
import {
 splitTrailingTranslation,
 stripLeadingEmoji,
} from "@/features/hanzihome/reader-adapters/business-chinese.adapter";
import type { TextbookLesson } from "@/features/hanzihome/static-json/textbook-catalog";
import { SpeakableBusinessChineseText } from "./BusinessChineseText";
import {
 businessChineseVisibleBlocks,
 pairPracticeBlankAnswers,
} from "./business-chinese-study-utils";
import { isTextbookExercise, readTextbookExercise } from "./textbook-exercises";

type LessonSection = TextbookLesson["sections"][number];
type LessonBlock = LessonSection["blocks"][number];

const LEADING_ITEM_NUMBER = /^([（(]\d+[)）]|\d+[.．、)）]?|[①-⑳])/u;

export type PracticeAnswerTableItem = {
 readonly id: string;
 readonly caption: string;
 readonly headers: readonly string[];
 readonly rows: readonly (readonly string[])[];
 readonly hasLeadingNumberColumn: boolean;
};

export type PracticeAnswerLineItem = {
 readonly id: string;
 readonly label: string;
 readonly answerLines: ReadonlyArray<{ source: string; translation: string }>;
 readonly speakable: boolean;
};

export type PracticeAnswerGroup = {
 readonly id: string;
 readonly title: string;
 readonly tables: readonly PracticeAnswerTableItem[];
 readonly lines: readonly PracticeAnswerLineItem[];
};

function extractItemLabel(prompt: string, fallbackIndex: number): string {
 const match = prompt.trim().match(LEADING_ITEM_NUMBER);
 if (match?.[1]) {
  return match[1].replace(/[.．、]$/u, "");
 }
 return String(fallbackIndex);
}

function buildTableAnswerItem(block: LessonBlock): PracticeAnswerTableItem | null {
 const answerCols = block.answerColumnIndexes ?? [];
 if (answerCols.length === 0 || block.rows.length < 2) return null;
 const headerRow = block.rows[0] ?? [];
 const firstHeader = (headerRow[0] ?? "").trim();
 const hasLeadingNumberColumn = /^(?:stt|câu|số|#)$/iu.test(firstHeader) && !answerCols.includes(0);
 const selectedIndexes = hasLeadingNumberColumn ? [0, ...answerCols] : [...answerCols];
 const headers = selectedIndexes.map((index) => headerRow[index] ?? "");
 const rows = block.rows.slice(1).map((row) => selectedIndexes.map((index) => row[index] ?? ""));
 return {
  id: block.id,
  caption: block.text.trim(),
  headers,
  rows,
  hasLeadingNumberColumn,
 };
}

/** Collects every keyed exercise and answer-column table across practice sections, grouped by subheading. */
export function extractPracticeAnswerGroups(
 sections: readonly LessonSection[],
 canonicalVocabularyTableIds: readonly string[],
): PracticeAnswerGroup[] {
 const groups: PracticeAnswerGroup[] = [];

 for (const section of sections) {
  if (section.category !== "practice") continue;
  const visibleBlocks = businessChineseVisibleBlocks(section, canonicalVocabularyTableIds);
  const { pairedAnswers, consumedAnswerBlockIds } = pairPracticeBlankAnswers(visibleBlocks);

  let currentId = section.id;
  let currentTitle = stripLeadingEmoji(section.title);
  let currentTables: PracticeAnswerTableItem[] = [];
  let currentLines: PracticeAnswerLineItem[] = [];
  let exerciseCounter = 0;

  const flushGroup = () => {
   if (currentTables.length > 0 || currentLines.length > 0) {
    groups.push({
     id: currentId,
     title: currentTitle,
     tables: currentTables,
     lines: currentLines,
    });
    currentTables = [];
    currentLines = [];
   }
  };

  for (const block of visibleBlocks) {
   if (consumedAnswerBlockIds.has(block.id)) continue;

   if (block.type === "subheading") {
    flushGroup();
    currentId = block.id;
    currentTitle = block.text.trim();
    exerciseCounter = 0;
    continue;
   }

   if (block.type === "table") {
    const tableItem = buildTableAnswerItem(block);
    if (tableItem) currentTables.push(tableItem);
    continue;
   }

   if (isTextbookExercise(block, pairedAnswers)) {
    const { item: parsed, answer } = readTextbookExercise(block, pairedAnswers.get(block.id));
    if (!answer.trim()) continue;
    exerciseCounter += 1;
    currentLines.push({
     id: block.id,
     label: extractItemLabel(parsed.displayPrompt, exerciseCounter),
     answerLines: answer.split("\n").map((line) => splitTrailingTranslation(line)),
     speakable: !section.audio && !block.audioCue,
    });
   }
  }

  flushGroup();
 }

 return groups;
}

/** Answers-only view for the lesson Bài tập tab: hides question prompts and interactive inputs. */
export function BusinessChinesePracticeAnswerKey({
 sections,
 displayMode,
 canonicalVocabularyTableIds,
}: {
 sections: readonly LessonSection[];
 displayMode: LessonDisplayMode;
 canonicalVocabularyTableIds: readonly string[];
}) {
 const groups = extractPracticeAnswerGroups(sections, canonicalVocabularyTableIds);
 const answerDisplayMode: LessonDisplayMode = { ...displayMode, showAnswers: true };

 if (groups.length === 0) {
  return (
   <Card variant="subtle" padding="md">
    <Typography variant="bodySmall" tone="secondary">
     Bài học này chưa có đáp án sẵn trong phần bài tập.
    </Typography>
   </Card>
  );
 }

 return (
  <div className="grid min-w-0 gap-4">
   {groups.map((group) => (
    <section
     key={group.id}
     id={group.id}
     className="grid min-w-0 scroll-mt-24 gap-2.5 rounded-xl border border-border-subtle bg-surface/50 p-3.5 sm:p-4"
    >
     <header>
      <SpeakableBusinessChineseText
       pronunciationId={`${group.id}:answer-key-title`}
       text={group.title}
       displayMode={answerDisplayMode}
       variant="cardTitle"
       weight="black"
       compactHanzi
       learnerContent
       speakable={false}
      />
     </header>

     <div className="grid min-w-0 gap-2">
      {group.tables.map((item) => (
       <div key={item.id} className="grid min-w-0 gap-1.5">
        {item.caption ? (
         <Typography variant="caption" tone="secondary" weight="semibold">
          {item.caption}
         </Typography>
        ) : null}
        <div className="min-w-0 max-w-full overflow-x-auto">
         <table className="w-full border-collapse text-left">
          <thead>
           <tr>
            {!item.hasLeadingNumberColumn ? (
             <th
              scope="col"
              className="w-12 border-b border-border-subtle px-2 py-1.5 text-xs font-semibold text-muted-foreground"
             >
              STT
             </th>
            ) : null}
            {item.headers.map((header, colIndex) => (
             <th
              key={`${item.id}:h:${colIndex}`}
              scope="col"
              className="border-b border-border-subtle px-2 py-1.5 text-xs font-semibold text-muted-foreground"
             >
              {header}
             </th>
            ))}
           </tr>
          </thead>
          <tbody>
           {item.rows.map((row, rowIndex) => (
            <tr
             key={`${item.id}:r:${rowIndex}`}
             className="border-b border-border-subtle/70 last:border-b-0"
            >
             {!item.hasLeadingNumberColumn ? (
              <td className="px-2 py-1.5 align-top text-xs font-semibold text-muted-foreground tabular-nums">
               {rowIndex + 1}
              </td>
             ) : null}
             {row.map((cell, colIndex) => (
              <td key={`${item.id}:r:${rowIndex}:c:${colIndex}`} className="px-2 py-1.5 align-top">
               {item.hasLeadingNumberColumn && colIndex === 0 ? (
                <Typography
                 variant="caption"
                 tone="secondary"
                 weight="semibold"
                 className="tabular-nums"
                >
                 {cell}
                </Typography>
               ) : (
                <SpeakableBusinessChineseText
                 pronunciationId={`${item.id}:ak:${rowIndex}:${colIndex}`}
                 text={cell}
                 displayMode={answerDisplayMode}
                 variant="bodySmall"
                 compactHanzi
                 learnerContent
                />
               )}
              </td>
             ))}
            </tr>
           ))}
          </tbody>
         </table>
        </div>
       </div>
      ))}

      {group.lines.map((item) => (
       <div
        key={item.id}
        id={item.id}
        className="flex min-w-0 items-start gap-2.5 border-t border-border-subtle/70 pt-2 first:border-t-0 first:pt-0"
       >
        <Badge variant="default" size="sm" casing="natural" className="shrink-0 tabular-nums">
         {item.label}
        </Badge>
        <div className="grid min-w-0 flex-1 gap-1">
         {item.answerLines.map(({ source, translation }, lineIndex) => (
          <div key={`${item.id}:ak-line:${lineIndex}`}>
           <SpeakableBusinessChineseText
            pronunciationId={`${item.id}:ak:${lineIndex}`}
            text={source}
            displayMode={answerDisplayMode}
            compactHanzi
            learnerContent
            speakable={item.speakable}
            variant="body"
           />
           {translation && answerDisplayMode.showMeaning ? (
            <TranslationText variant="bodySmall" tone="muted" leading="relaxed">
             {translation}
            </TranslationText>
           ) : null}
          </div>
         ))}
        </div>
       </div>
      ))}
     </div>
    </section>
   ))}
  </div>
 );
}
