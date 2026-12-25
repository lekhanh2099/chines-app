"use client";

import { useState, type ComponentProps } from "react";
import { useTranslations } from "next-intl";

import { Input } from "@/components/ui/forms/input";

import { MAX_PLAYLIST_NAME_LENGTH } from "../../model/listening-playlist.schemas";

/** Renames on Enter and on leaving the field. Escape, or an empty name, brings the old one back. */
export function PlaylistNameField({
 name,
 onRename,
 ...props
}: Omit<
 ComponentProps<typeof Input>,
 "value" | "defaultValue" | "maxLength" | "onChange" | "onBlur" | "onKeyDown"
> & {
 name: string;
 onRename: (name: string) => void;
}) {
 const t = useTranslations("PassiveListening.picker");
 const [text, setText] = useState<string>();

 const finish = () => {
  const newName = text?.trim();
  setText(undefined);
  if (newName && newName !== name) onRename(newName);
 };

 return (
  <Input
   {...props}
   aria-label={t("nameLabel")}
   value={text ?? name}
   maxLength={MAX_PLAYLIST_NAME_LENGTH}
   autoComplete="off"
   onChange={(event) => setText(event.target.value)}
   onBlur={finish}
   onKeyDown={(event) => {
    // Enter also ends the composition of an input method, such as Telex or Pinyin.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key === "Escape") setText(undefined);
   }}
  />
 );
}
