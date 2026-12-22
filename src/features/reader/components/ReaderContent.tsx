"use client";

import { Fragment, memo } from "react";
import { useTranslations } from "next-intl";

import { LearnerHanziText } from "@/components/patterns/learner-text";
import { Typography } from "@/components/ui/display/typography";
import { useOpensInBrowser } from "@/hooks/useOpensInBrowser";
import { useReaderDisplay, useReaderSelector, useReaderServices } from "../runtime/reader-context";
import { GlyphBudgetProvider, splitGlyphBudget, useGlyphBudget } from "./glyph-budget";
import { ReaderSegment } from "./ReaderSegment";
import { getReaderTitleTypographyStyle } from "./reader-typography";
import { READING_PLACE_SCRIPTS } from "../runtime/reading-place";
import { useReaderContentPositionSync } from "../runtime/use-reader-position-sync";

/** Only for the HTML of a page: a script that React adds in the browser does not run. */
function PageScript({ source }: { source: string }) {
 return useOpensInBrowser() ? null : <script dangerouslySetInnerHTML={{ __html: source }} />;
}

export const ReaderContent = memo(function ReaderContent() {
 const t = useTranslations("Reader.study.chrome.surface");
 const content = useReaderSelector((state) => state.content);
 const { value: display } = useReaderDisplay();
 const { renderSection } = useReaderServices();
 const hasText = content.segmentIds.length > 0;
 useReaderContentPositionSync();
 const budgets = splitGlyphBudget(
  useGlyphBudget(),
  content.segmentIds.map((id) => content.segmentsById[id]?.zh ?? ""),
 );
 const budgetBySegmentId = new Map(
  content.segmentIds.map((id, index) => [id, budgets[index] ?? 0]),
 );
 const renderSegment = (segmentId: string) => (
  <GlyphBudgetProvider key={segmentId} value={budgetBySegmentId.get(segmentId) ?? 0}>
   <ReaderSegment segmentId={segmentId} />
  </GlyphBudgetProvider>
 );
 const grouped = new Set(
  content.sectionIds.flatMap((id) => content.sectionsById[id]?.segmentIds ?? []),
 );
 const ungrouped = content.segmentIds.filter((id) => !grouped.has(id));
 return (
  <div className="grid min-w-0 gap-6" data-reader-content={content.id}>
   {hasText ? <PageScript source={READING_PLACE_SCRIPTS.before} /> : null}
   {content.title ? (
    <header className="grid min-w-0 gap-2 border-b border-border-subtle pb-5">
     {content.title.zh ? (
      <div className="text-balance">
       <LearnerHanziText
        as="h2"
        size="title"
        leading="snug"
        wrapping="breakWords"
        style={getReaderTitleTypographyStyle(display)}
       >
        {content.title.zh}
       </LearnerHanziText>
      </div>
     ) : null}
     {display.showPinyin && content.title.pinyin ? (
      <Typography lang="zh-Latn-pinyin" variant="bodySmall" tone="accent" wrapping="breakWords">
       {content.title.pinyin}
      </Typography>
     ) : null}
     {display.showMeaning && content.title.vi ? (
      <div className="text-pretty">
       <Typography variant="bodySmall" tone="secondary" leading="relaxed" wrapping="breakWords">
        {content.title.vi}
       </Typography>
      </div>
     ) : null}
    </header>
   ) : null}
   {hasText ? null : <Typography tone="muted">{t("empty")}</Typography>}
   {content.sectionIds.map((id) => {
    const section = content.sectionsById[id];
    if (!section) return null;
    const sectionContent = (
     <section className="grid min-w-0 gap-3" data-reader-section={id}>
      <Typography as="h3" variant="sectionTitle" wrapping="breakWords">
       {section.title}
      </Typography>
      {section.segmentIds.length > 0 ? (
       <div className="grid min-w-0 divide-y divide-border-subtle/70">
        {section.segmentIds.map(renderSegment)}
       </div>
      ) : null}
     </section>
    );
    return (
     <Fragment key={id}>
      {renderSection ? renderSection({ section, content: sectionContent }) : sectionContent}
     </Fragment>
    );
   })}
   {ungrouped.length > 0 ? (
    <div className="grid min-w-0 divide-y divide-border-subtle/70">
     {ungrouped.map(renderSegment)}
    </div>
   ) : null}
   {hasText ? <PageScript source={READING_PLACE_SCRIPTS.behind} /> : null}
  </div>
 );
});
