import { useTranslations } from "next-intl";
import { Typography } from "@/components/ui/display/typography";
import { Pencil } from "lucide-react";

import { Badge } from "@/components/ui/display/badge";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { RadicalSection } from "@/features/hanzihome/components/RadicalSection";
import {
 HanziText,
 StudyInstructionText,
} from "@/features/hanzihome/components/lesson-overview/hanzi-typography";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import type { StaticRadicalData } from "@/features/hanzihome/types";
import { radicalForms } from "./radical-workspace-utils";

type RadicalDetailPanelProps = {
 radical: StaticRadicalData;
 editMode: boolean;
 onEdit: () => void;
};

export function RadicalDetailPanel({ radical, editMode, onEdit }: RadicalDetailPanelProps) {
 const t = useTranslations("Radicals");
 const [mainForm = radical.radical, ...otherForms] = radicalForms(radical.radical);
 const relatedComponents = radical.relatedComponents ?? [];
 const groups = radical.groups ?? [];

 return (
  <div className="grid min-w-0 content-start gap-4">
   <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
    <HanziText size="hero" tone="primary" weight="black" leading="none">
     <ContextualHanzi text={mainForm} />
    </HanziText>
    <div className="grid min-w-0 flex-1 gap-1.5">
     <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <Typography as="h2" variant="sectionTitle" tone="default" weight="black">
       {radical.nameVi || t("unnamed")}
      </Typography>
      {otherForms.length > 0 ? (
       <HanziText as="span" size="card" tone="muted" aria-label={t("otherForms")}>
        {otherForms.join(" / ")}
       </HanziText>
      ) : null}
     </div>
     <div className="flex flex-wrap items-center gap-2">
      <Badge casing="natural">#{radical.index}</Badge>
      <Badge variant="info" casing="natural">
       {t("strokes", { count: radical.strokes ?? "?" })}
      </Badge>
     </div>
    </div>
    {editMode ? (
     <Button
      type="button"
      variant="outline"
      size="touch"
      disabled={!radical.editMeta}
      aria-label={t("editThis")}
      onClick={onEdit}
     >
      <Pencil data-icon="inline-start" />
      <span className="hidden sm:inline">{t("editThis")}</span>
     </Button>
    ) : null}
   </div>

   <Card asChild variant="default" padding="none">
    <div className="min-w-0 divide-y divide-border-subtle">
     <RadicalSection title={t("coreMeaning")}>
      <StudyInstructionText tone="default">
       {radical.coreMeaning.modern || t("noModern")}
      </StudyInstructionText>
      {radical.coreMeaning.history ? (
       <StudyInstructionText tone="muted">{radical.coreMeaning.history}</StudyInstructionText>
      ) : null}
     </RadicalSection>
     {radical.variants.length > 0 ? (
      <RadicalSection title={t("variants")}>
       <RadicalForms items={radical.variants} />
      </RadicalSection>
     ) : null}
     <RadicalSection title={t("recognition")}>
      <StudyInstructionText tone="default">
       {radical.recognition || t("noRecognition")}
      </StudyInstructionText>
     </RadicalSection>
     {radical.distinguish.length > 0 ? (
      <RadicalSection title={t("distinguish")}>
       <ul className="grid gap-2">
        {radical.distinguish.map((item) => (
         <li key={item}>
          <StudyInstructionText tone="default">{item}</StudyInstructionText>
         </li>
        ))}
       </ul>
      </RadicalSection>
     ) : null}
     {relatedComponents.length > 0 ? (
      <RadicalSection title={t("related")}>
       <RadicalForms items={relatedComponents} />
      </RadicalSection>
     ) : null}
     {groups.length > 0 ? (
      <RadicalSection title={t("groups")}>
       {groups.map((group) => (
        <div key={group.name} className="grid gap-0.5">
         <StudyInstructionText variant="bodySmall" tone="muted">
          {group.name}
         </StudyInstructionText>
         <HanziText as="p" size="large" tone="default" leading="relaxed" wrapping="breakWords">
          {group.chars.join(" ")}
         </HanziText>
        </div>
       ))}
      </RadicalSection>
     ) : null}
    </div>
   </Card>
  </div>
 );
}

/** Written forms, each with its note beside it. */
function RadicalForms({ items }: { items: StaticRadicalData["variants"] }) {
 return (
  <ul className="grid gap-2">
   {items.map((item) => (
    <li key={`${item.form}-${item.note}`} className="flex min-w-0 items-baseline gap-3">
     <HanziText as="span" size="large" tone="primary" leading="none" className="min-w-7 shrink-0">
      {item.form}
     </HanziText>
     <StudyInstructionText tone="default">{item.note}</StudyInstructionText>
    </li>
   ))}
  </ul>
 );
}
