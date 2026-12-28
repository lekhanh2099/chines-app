"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";

import { withForm } from "@/components/form";
import type { CustomVocabItem } from "@/features/hanzihome/types";

import { suggestPinyin } from "./suggest-pinyin";

/** What the learner writes of a word, as the form holds it. */
export function ownWordValues({
 hanzi = "",
 pinyin = "",
 hanviet = "",
 meaning = "",
 exampleZh = "",
}: Partial<CustomVocabItem> = {}) {
 return { hanzi, pinyin, hanviet, meaning, exampleZh };
}

/**
 * The fields of a word that only the learner has. The pinyin follows the written form until the
 * learner writes their own. `children` stand in for all fields but the written form.
 */
export const OwnWordFields = withForm({
 defaultValues: ownWordValues(),
 props: {
  /** The word is on its way in: the cursor waits in the first field, and a word there gets its pinyin. */
  isNew: false,
 },
 render: function OwnWordFields({ form, isNew, children }) {
  const t = useTranslations("Inspector.store.form");
  const filledHanzi = useRef(form.state.values.hanzi);

  const fillPinyin = async (hanzi: string) => {
   const [before, suggested] = await Promise.all([filledHanzi.current, hanzi].map(suggestPinyin));
   const current = form.getFieldValue("pinyin").trim();
   filledHanzi.current = hanzi;
   if (current === "" || current === before) form.setFieldValue("pinyin", suggested);
  };
  const required = ({ value }: { value: string }) => (value.trim() ? undefined : t("required"));

  return (
   <div className="grid min-w-0 content-start gap-4">
    <form.AppField
     name="hanzi"
     validators={{ onSubmit: required }}
     listeners={{
      onMount: ({ value }) => {
       if (isNew) void fillPinyin(value);
      },
      onChangeDebounceMs: 300,
      onChange: ({ value }) => void fillPinyin(value),
     }}
    >
     {(field) => (
      <field.TextField
       label={t("hanzi")}
       quietLabel
       required
       font="hanzi"
       lang="zh-CN"
       autoComplete="off"
       autoFocus={isNew}
      />
     )}
    </form.AppField>
    {children ?? (
     <>
      <div className="grid min-w-0 grid-cols-2 items-start gap-3">
       <form.AppField name="pinyin">
        {(field) => (
         <field.TextField
          label={t("pinyin")}
          quietLabel
          description={t("pinyinHint")}
          autoComplete="off"
         />
        )}
       </form.AppField>
       <form.AppField name="hanviet">
        {(field) => <field.TextField label={t("hanViet")} quietLabel autoComplete="off" />}
       </form.AppField>
      </div>
      <form.AppField name="meaning" validators={{ onSubmit: required }}>
       {(field) => <field.TextField label={t("meaning")} quietLabel required autoComplete="off" />}
      </form.AppField>
      <form.AppField name="exampleZh">
       {(field) => <field.Textarea label={t("example")} quietLabel font="hanzi" lang="zh-CN" />}
      </form.AppField>
     </>
    )}
   </div>
  );
 },
});
