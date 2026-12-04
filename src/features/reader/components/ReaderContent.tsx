"use client";

import { Fragment, memo } from "react";
import { useTranslations } from "next-intl";

import { LearnerHanziText } from "@/components/patterns/learner-text";
import { Typography } from "@/components/ui/display/typography";
import { useReaderDisplay, useReaderSelector, useReaderServices } from "../runtime/reader-context";
import { ReaderSegment } from "./ReaderSegment";
import { getReaderTypographyStyle } from "./reader-typography";
import { useReaderContentPositionSync } from "../runtime/use-reader-position-sync";

export const ReaderContent = memo(function ReaderContent() {
 const t = useTranslations("Reader.study.chrome.surface");
 const content = useReaderSelector((state) => state.content);
 const { value: display } = useReaderDisplay();
 const { renderSection } = useReaderServices();
 useReaderContentPositionSync();
 const grouped = new Set(
  content.sectionIds.flatMap((id) => content.sectionsById[id]?.segmentIds ?? []),
 );
 const ungrouped = content.segmentIds.filter((id) => !grouped.has(id));
 return (
  <div className="grid min-w-0 gap-6" data-reader-content>
   {content.title ? (
    <header className="grid min-w-0 gap-1 border-b border-border-subtle pb-3">
     {content.title.zh ? (
      <LearnerHanziText
       as="h2"
       size="title"
       wrapping="breakWords"
       style={getReaderTypographyStyle(display, { size: "lg" })}
      >
       {content.title.zh}
      </LearnerHanziText>
     ) : null}
     {display.showPinyin && content.title.pinyin ? (
      <Typography lang="zh-Latn-pinyin" tone="muted" wrapping="breakWords">
       {content.title.pinyin}
      </Typography>
     ) : null}
     {display.showMeaning && content.title.vi ? (
      <Typography wrapping="breakWords">{content.title.vi}</Typography>
     ) : null}
    </header>
   ) : null}
   {content.segmentIds.length === 0 ? <Typography tone="muted">{t("empty")}</Typography> : null}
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
        {section.segmentIds.map((segmentId) => (
         <ReaderSegment key={segmentId} segmentId={segmentId} />
        ))}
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
     {ungrouped.map((segmentId) => (
      <ReaderSegment key={segmentId} segmentId={segmentId} />
     ))}
    </div>
   ) : null}
  </div>
 );
});
