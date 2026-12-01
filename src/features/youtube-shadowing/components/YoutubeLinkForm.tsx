"use client";

import { useId, useState, type FormEvent, type Ref } from "react";
import { Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { z } from "zod";

import { Button } from "@/components/ui/actions/button";
import { Typography } from "@/components/ui/display/typography";
import { Input } from "@/components/ui/forms/input";
import { Label } from "@/components/ui/forms/label";
import { useRouter } from "@/i18n/navigation";

import { parseYoutubeVideoId } from "../model/youtube-video-id";

const youtubeLinkFormDensitySchema = z.enum(["default", "compact"]);
type YoutubeLinkFormDensity = z.infer<typeof youtubeLinkFormDensitySchema>;

export function YoutubeLinkForm({
 initialValue = "",
 density = youtubeLinkFormDensitySchema.enum.default,
 inputRef,
 onSubmitted,
 formId,
}: {
 initialValue?: string;
 density?: YoutubeLinkFormDensity;
 inputRef?: Ref<HTMLInputElement>;
 onSubmitted?: () => void;
 formId?: string;
}) {
 const t = useTranslations("YoutubeShadowing");
 const router = useRouter();
 const inputId = useId();
 const [value, setValue] = useState(initialValue);
 const [hasError, setHasError] = useState(false);

 const isCompact = density === youtubeLinkFormDensitySchema.enum.compact;

 function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const parsedId = parseYoutubeVideoId(value);
  if (!parsedId) {
   setHasError(true);
   return;
  }

  setHasError(false);
  onSubmitted?.();
  router.push(`/shadowing?v=${parsedId}`);
 }

 return (
  <form id={formId} onSubmit={handleSubmit} className="grid min-w-0 gap-2" noValidate>
   {formId ? <Label htmlFor={inputId}>{t("linkForm.inputAria")}</Label> : null}
   <div
    className={formId ? "grid min-w-0" : "flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center"}
   >
    <div className="grid min-w-0 flex-1 gap-1.5">
     <Input
      id={inputId}
      ref={inputRef}
      type="url"
      value={value}
      onChange={(event) => {
       setValue(event.target.value);
       if (hasError) setHasError(false);
      }}
      density={isCompact ? "compact" : "default"}
      validation={hasError ? "danger" : "none"}
      placeholder={t("linkForm.placeholder")}
      aria-label={t("linkForm.inputAria")}
      aria-invalid={hasError ? "true" : undefined}
      aria-describedby={hasError ? `${inputId}-error` : undefined}
     />
     {hasError ? (
      <Typography id={`${inputId}-error`} as="p" variant="caption" tone="danger" role="alert">
       {t("linkForm.invalidUrl")}
      </Typography>
     ) : null}
    </div>
    {!formId ? (
     <Button type="submit" variant="default" size={isCompact ? "toolbar" : "touch"}>
      <Play data-icon="inline-start" aria-hidden="true" />
      {t("linkForm.submit")}
     </Button>
    ) : null}
   </div>
  </form>
 );
}
