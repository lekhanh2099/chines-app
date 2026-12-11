"use client";

import { type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { Separator } from "@/components/ui/layout/separator";
import { Switch } from "@/components/ui/forms/switch";
import { Typography } from "@/components/ui/display/typography";
import { cn } from "@/lib/utils";

import { HanziFontPreview, ReaderHanziText, StudyInstructionText } from "./hanzi-typography";
import { ProgressiveStudyText } from "./ProgressiveStudyText";
import type { HanziReaderFont, HanziReaderSize, LessonDisplayMode } from "./types";

export const fontOptions: Array<{ value: HanziReaderFont; label: string }> = [
 { value: "songti", label: "Noto Serif SC" },
 { value: "pinyin", label: "Pinyin" },
 { value: "kaiti", label: "Khải thư · 楷体" },
 { value: "fangsong", label: "Phỏng Tống · 仿宋" },
 { value: "ma-shan", label: "Ma Shan Zheng" },
 { value: "xiaowei", label: "ZCOOL XiaoWei" },
];

export const sizeOptions: Array<{
 value: HanziReaderSize;
 label: string;
 sample: string;
}> = [
 { value: "md", label: "Vừa", sample: "A" },
 { value: "lg", label: "Lớn", sample: "A" },
 { value: "xl", label: "Rất lớn", sample: "A" },
 { value: "2xl", label: "Siêu lớn", sample: "A" },
 { value: "3xl", label: "Cực lớn", sample: "A" },
];

const LessonReadingVisibilityKeySchema = z.enum([
 "showPinyin",
 "showMeaning",
 "showAnswers",
 "showSeparableVerbs",
]);

export const visibilityOptions: Array<{
 key: z.infer<typeof LessonReadingVisibilityKeySchema>;
 label: string;
 description: string;
}> = [
 {
  key: LessonReadingVisibilityKeySchema.enum.showPinyin,
  label: "Pinyin",
  description: "Hiện phiên âm dưới câu tiếng Trung.",
 },
 {
  key: "showMeaning",
  label: "Nghĩa",
  description: "Hiện bản dịch tiếng Việt khi đọc.",
 },
 {
  key: "showAnswers",
  label: "Đáp án",
  description: "Hiện đáp án ở các phần bài tập có hỗ trợ.",
 },
 {
  key: "showSeparableVerbs",
  label: "Từ ly hợp",
  description: "Tô màu hai phần của từ ly hợp, mỗi loại cấu trúc một màu.",
 },
];

export const revealOptions: Array<{
 value: LessonDisplayMode["revealMode"];
 label: string;
}> = [
 { value: "always", label: "Hiện sẵn" },
 { value: "tap", label: "Bấm để mở" },
];

type LessonReadingSettingsProps = {
 displayMode: LessonDisplayMode;
 onChange: (updates: Partial<LessonDisplayMode>) => void;
 className?: string;
};

export function LessonReadingSettings({
 displayMode,
 onChange,
 className,
}: LessonReadingSettingsProps) {
 const t = useTranslations("Reader.study.chrome.tools");

 return (
  <div
   className={cn(
    "grid min-w-0 gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)] md:items-start",
    className,
   )}
  >
   <div className="grid min-w-0 gap-4">
    <SettingsGroup label="Kiểu chữ">
     <div className="grid grid-cols-2 gap-1.5">
      {fontOptions.map((option) => {
       const active = displayMode.hanziFont === option.value;
       return (
        <Button
         key={option.value}
         variant={active ? "segmentedActive" : "ghost"}
         align="start"
         wrap="normal"
         size="touch"
         aria-pressed={active}
         onClick={() => onChange({ hanziFont: option.value })}
        >
         <HanziFontPreview as="span" font={option.value} leading="none">
          文
         </HanziFontPreview>
         <StudyInstructionText as="span" variant="bodySmall">
          {option.label}
         </StudyInstructionText>
        </Button>
       );
      })}
     </div>
    </SettingsGroup>

    <Separator />

    <SettingsGroup label="Cỡ chữ">
     <SegmentedControl<HanziReaderSize>
      value={displayMode.hanziSize}
      items={sizeOptions.map((option) => ({
       key: option.value,
       label: option.label,
      }))}
      onChange={(hanziSize) => onChange({ hanziSize })}
      density="touch"
      layout="wrap"
      aria-label="Cỡ chữ Hán"
     />
    </SettingsGroup>

    <Separator />

    <SettingsGroup label={t("revealMode")}>
     <SegmentedControl<LessonDisplayMode["revealMode"]>
      value={displayMode.revealMode}
      items={revealOptions.map((option) => ({
       key: option.value,
       label: option.label,
      }))}
      onChange={(revealMode) => onChange({ revealMode })}
      density="touch"
      layout="wrap"
      aria-label={t("revealMode")}
     />
     {displayMode.revealMode === "tap" ? (
      <StudyInstructionText variant="caption" tone="muted" weight="medium" leading="relaxed">
       Bấm trực tiếp vào câu để chuyển lần lượt Hán tự → Pinyin → nghĩa. Xem trước bên cạnh cũng
       hoạt động như nội dung thật.
      </StudyInstructionText>
     ) : null}
    </SettingsGroup>

    <Separator />

    <SettingsGroup label="Hiển thị">
     <div className="divide-y divide-border-subtle">
      {visibilityOptions.map((option) => {
       const active = displayMode[option.key];
       const disabled =
        displayMode.revealMode === "tap" &&
        (option.key === "showPinyin" || option.key === "showMeaning");

       return (
        <div
         key={option.key}
         className="flex min-h-11 min-w-0 items-center justify-between gap-4 py-2.5"
        >
         <div className="grid min-w-0 gap-0.5">
          <Typography as="p" variant="label" tone="default" weight="bold">
           {option.label}
          </Typography>
          <Typography as="p" variant="bodySmall" tone="muted">
           {disabled ? "Được điều khiển bằng chế độ Bấm để mở." : option.description}
          </Typography>
         </div>
         <Switch
          checked={active}
          disabled={disabled}
          onCheckedChange={(checked) => onChange({ [option.key]: checked })}
          aria-label={`${active ? "Ẩn" : "Hiện"} ${option.label}`}
         />
        </div>
       );
      })}
      <div className="flex min-h-11 min-w-0 items-center justify-between gap-4 py-2.5">
       <div className="grid min-w-0 gap-0.5">
        <Typography as="p" variant="label" tone="default" weight="bold">
         {t("autoPinyin")}
        </Typography>
        <Typography as="p" variant="bodySmall" tone="muted">
         {t("autoPinyinDescription")}
        </Typography>
       </div>
       <Switch
        checked={displayMode.autoDetectPinyin}
        onCheckedChange={(checked) => onChange({ autoDetectPinyin: checked })}
        aria-label={t("autoPinyin")}
       />
      </div>
     </div>
    </SettingsGroup>
   </div>

   <ReadingSettingsPreview displayMode={displayMode} />
  </div>
 );
}

function ReadingSettingsPreview({ displayMode }: { displayMode: LessonDisplayMode }) {
 return (
  <Card variant="default" padding="md" className="grid min-w-0 gap-4 md:sticky md:top-4">
   <div className="flex items-start justify-between gap-3">
    <div className="grid gap-1">
     <Typography as="h3" variant="sectionTitle" tone="default" weight="bold">
      Xem trước
     </Typography>
     <Typography as="p" variant="bodySmall" tone="muted">
      Đây là cách nội dung học sẽ hiển thị với thiết lập hiện tại.
     </Typography>
    </div>
    <ReaderHanziText as="span" displayMode={displayMode} size="lg" leading="none" tone="accent">
     文
    </ReaderHanziText>
   </div>

   <div className="grid gap-3">
    <StudyInstructionText
     variant="overline"
     tone="muted"
     weight="black"
     tracking="wide"
     transform="uppercase"
    >
     Bài đọc
    </StudyInstructionText>
    <div>
     <ProgressiveStudyText
      key={displayMode.revealMode}
      zh="开始自己安排时间以后，我才发现，学得久比一时学得快更重要。"
      pinyin="Kāishǐ zìjǐ ānpái shíjiān yǐhòu, wǒ cái fāxiàn, xué de jiǔ bǐ yìshí xué de kuài gèng zhòngyào."
      vi="Sau khi bắt đầu tự sắp xếp thời gian, tôi mới nhận ra học bền lâu quan trọng hơn việc chỉ học nhanh trong chốc lát."
      displayMode={displayMode}
     />
    </div>
   </div>

   <Separator />

   <div className="grid gap-2">
    <StudyInstructionText
     variant="overline"
     tone="muted"
     weight="black"
     tracking="wide"
     transform="uppercase"
    >
     Bài tập
    </StudyInstructionText>
    <StudyInstructionText as="p" tone="secondary">
     Hoàn thành câu với cấu trúc phù hợp:
    </StudyInstructionText>
    <ReaderHanziText displayMode={displayMode} size="lg" className="block">
     我___开始自己安排时间，___发现每天复习一点更有效。
    </ReaderHanziText>
    {displayMode.showAnswers ? (
     <StudyInstructionText as="p" tone="success" weight="bold">
      Đáp án hiển thị: 是从…以后才…
     </StudyInstructionText>
    ) : (
     <StudyInstructionText as="p" variant="caption" tone="muted">
      Đáp án đang ẩn theo thiết lập hiện tại.
     </StudyInstructionText>
    )}
   </div>
  </Card>
 );
}

function SettingsGroup({ label, children }: { label: string; children: ReactNode }) {
 return (
  <section className="grid gap-3">
   <Typography as="h3" variant="label" weight="semibold">
    {label}
   </Typography>
   {children}
  </section>
 );
}
