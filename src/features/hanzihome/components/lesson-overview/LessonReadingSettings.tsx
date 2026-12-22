"use client";

import { useTranslations } from "next-intl";
import { z } from "zod";

import { SettingsRow, SettingsRowGroup } from "@/components/patterns/settings-row";
import { Card } from "@/components/ui/layout/card";
import {
 Select,
 SelectContent,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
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
  <div className={cn("@container min-w-0", className)}>
   <div className="grid min-w-0 gap-6 @3xl:grid-cols-[minmax(0,1.2fr)_minmax(16rem,0.8fr)] @3xl:items-start">
    <div className="grid min-w-0 gap-6">
     <SettingsRowGroup title="Kiểu chữ">
      <SettingsRow label={t("font")} controlId="reading-font">
       <Select
        value={displayMode.hanziFont}
        onValueChange={(value) => {
         const option = fontOptions.find((item) => item.value === value);
         if (option) onChange({ hanziFont: option.value });
        }}
       >
        <SelectTrigger id="reading-font" className="w-52 max-w-full">
         <SelectValue>
          <HanziFontPreview as="span" font={displayMode.hanziFont} leading="none">
           文
          </HanziFontPreview>
          {fontOptions.find((option) => option.value === displayMode.hanziFont)?.label}
         </SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
         {fontOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
           <HanziFontPreview as="span" font={option.value} leading="none">
            文
           </HanziFontPreview>
           {option.label}
          </SelectItem>
         ))}
        </SelectContent>
       </Select>
      </SettingsRow>
      <SettingsRow label={t("size")} controlId="reading-size">
       <Select
        value={displayMode.hanziSize}
        onValueChange={(value) => {
         const option = sizeOptions.find((item) => item.value === value);
         if (option) onChange({ hanziSize: option.value });
        }}
       >
        <SelectTrigger id="reading-size" className="w-52 max-w-full">
         <SelectValue>
          {sizeOptions.find((option) => option.value === displayMode.hanziSize)?.label}
         </SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
         {sizeOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
           {option.label}
          </SelectItem>
         ))}
        </SelectContent>
       </Select>
      </SettingsRow>
     </SettingsRowGroup>

     <SettingsRowGroup title={t("display")}>
      <SettingsRow
       label={t("revealMode")}
       description={
        displayMode.revealMode === "tap"
         ? "Bấm trực tiếp vào câu để chuyển lần lượt Hán tự → Pinyin → nghĩa. Khung xem trước cũng hoạt động như nội dung thật."
         : undefined
       }
       controlId="reading-reveal"
      >
       <Select
        value={displayMode.revealMode}
        onValueChange={(value) => {
         const option = revealOptions.find((item) => item.value === value);
         if (option) onChange({ revealMode: option.value });
        }}
       >
        <SelectTrigger id="reading-reveal" className="w-52 max-w-full">
         <SelectValue>
          {revealOptions.find((option) => option.value === displayMode.revealMode)?.label}
         </SelectValue>
        </SelectTrigger>
        <SelectContent align="end">
         {revealOptions.map((option) => (
          <SelectItem key={option.value} value={option.value}>
           {option.label}
          </SelectItem>
         ))}
        </SelectContent>
       </Select>
      </SettingsRow>
      {visibilityOptions.map((option) => {
       const active = displayMode[option.key];
       const disabled =
        displayMode.revealMode === "tap" &&
        (option.key === "showPinyin" || option.key === "showMeaning");

       return (
        <SettingsRow
         key={option.key}
         label={option.label}
         description={disabled ? "Được điều khiển bằng chế độ Bấm để mở." : option.description}
        >
         <Switch
          checked={active}
          disabled={disabled}
          onCheckedChange={(checked) => onChange({ [option.key]: checked })}
          aria-label={`${active ? "Ẩn" : "Hiện"} ${option.label}`}
         />
        </SettingsRow>
       );
      })}
      <SettingsRow label={t("autoPinyin")} description={t("autoPinyinDescription")}>
       <Switch
        checked={displayMode.autoDetectPinyin}
        onCheckedChange={(checked) => onChange({ autoDetectPinyin: checked })}
        aria-label={t("autoPinyin")}
       />
      </SettingsRow>
     </SettingsRowGroup>
    </div>

    <ReadingSettingsPreview displayMode={displayMode} />
   </div>
  </div>
 );
}

function ReadingSettingsPreview({ displayMode }: { displayMode: LessonDisplayMode }) {
 return (
  <Card variant="default" padding="md" className="grid min-w-0 gap-4 @3xl:sticky @3xl:top-4">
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
