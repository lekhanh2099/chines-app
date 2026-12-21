"use client";

import { useSelector } from "@tanstack/react-store";
import { ChevronDown, ChevronUp, PlugZap, ShieldCheck, Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
 useEffect,
 useState,
 useSyncExternalStore,
 type ComponentProps,
 type ReactNode,
} from "react";
import { toast } from "sonner";
import { z } from "zod";

import { PageContainer } from "@/components/layout/workspace/page-container";
import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { ActionCard } from "@/components/ui/actions/action-card";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { IconTile } from "@/components/ui/display/icon-tile";
import { Label } from "@/components/ui/forms/label";
import { Separator } from "@/components/ui/layout/separator";
import { Switch } from "@/components/ui/forms/switch";
import { Tabs, TabsContent } from "@/components/ui/navigation/tabs";
import { Typography } from "@/components/ui/display/typography";
import { Link, useRouter } from "@/i18n/navigation";
import { readStudyMetrics } from "@/lib/storage/storage-persistence";
import { focusModeStore } from "@/stores/shell/focus-mode-store";

import { AiSettingsWorkspace } from "./AiSettingsWorkspace";
import { AppearanceSettingsSection } from "./components/AppearanceSettingsSection";

const SettingsSectionSchema = z.enum(["app", "reading", "ai", "management"]);
const SettingsSectionParamSchema = z.string().optional();

export function resolveSettingsSection(
 value: z.input<typeof SettingsSectionParamSchema>,
 canManageContent: boolean,
) {
 const param = SettingsSectionParamSchema.safeParse(value);
 if (!param.success) return SettingsSectionSchema.enum.app;

 const parsed = SettingsSectionSchema.safeParse(param.data);
 if (!parsed.success) return SettingsSectionSchema.enum.app;
 if (parsed.data === SettingsSectionSchema.enum.management && !canManageContent) {
  return SettingsSectionSchema.enum.app;
 }
 return parsed.data;
}

type SettingsPageContentProps = {
 sectionValue: z.input<typeof SettingsSectionParamSchema>;
 aiPanelValue?: string;
 canManageContent: boolean;
 readingSettings: ReactNode;
 dailyReadingSettings: ReactNode;
};

function subscribeHydration() {
 return () => undefined;
}

function getClientHydrated() {
 return true;
}

function getServerHydrated() {
 return false;
}

export function SettingsPageContent({
 sectionValue,
 aiPanelValue,
 canManageContent,
 readingSettings,
 dailyReadingSettings,
}: SettingsPageContentProps) {
 const t = useTranslations("Settings");
 const shellT = useTranslations("Shell");
 const section = resolveSettingsSection(sectionValue, canManageContent);
 const router = useRouter();
 const isHydrated = useSyncExternalStore(subscribeHydration, getClientHydrated, getServerHydrated);
 const focusModeEnabled = useSelector(focusModeStore, (state) => state.enabled);
 const { setEnabled: setFocusModeEnabled } = focusModeStore.actions;
 const userId = useOptionalClientSession()?.userId;
 const [deviceInfoOpen, setDeviceInfoOpen] = useState(false);
 const [metrics, setMetrics] = useState(readStudyMetrics);
 useEffect(() => {
  if (section !== "app") return;
  const frame = window.requestAnimationFrame(() => setMetrics(readStudyMetrics()));
  return () => window.cancelAnimationFrame(frame);
 }, [section, userId]);

 return (
  <PageContainer>
   <div className="grid w-full min-w-0 gap-3">
    <Typography as="h1" variant="pageTitle" className="sr-only">
     {t("title")}
    </Typography>

    <Tabs<z.infer<typeof SettingsSectionSchema>>
     className="w-full min-w-0"
     layout="wrap"
     value={section}
     items={[
      { key: SettingsSectionSchema.enum.app, label: t("tabs.app") },
      { key: SettingsSectionSchema.enum.reading, label: t("tabs.reading") },
      { key: SettingsSectionSchema.enum.ai, label: t("tabs.ai") },
      ...(canManageContent
       ? [
          {
           key: SettingsSectionSchema.enum.management,
           label: t("tabs.management"),
          },
         ]
       : []),
     ]}
     onValueChange={(nextSection) => {
      const href =
       nextSection === SettingsSectionSchema.enum.ai
        ? "/settings?section=ai&panel=providers"
        : `/settings?section=${nextSection}`;
      router.push(href, { scroll: false });
     }}
    >
     <TabsContent active={section === SettingsSectionSchema.enum.app} className="grid gap-6 pt-5">
      <AppearanceSettingsSection />
      <Separator />

      <section className="grid gap-2">
       <SectionHeading
        title={t("learningBehavior.title")}
        description={t("learningBehavior.description")}
       />

       <div className="grid">
        <SettingsToggleRow
         id="focus-mode"
         label={t("learningBehavior.focusMode")}
         description={t("learningBehavior.focusModeDescription")}
         checked={isHydrated && focusModeEnabled}
         onCheckedChange={(enabled) => {
          if (enabled && !focusModeEnabled) {
           toast.warning(t("learningBehavior.focusModeEnabled"), { duration: 5200 });
          }
          setFocusModeEnabled(enabled);
         }}
         tone="warning"
        />
       </div>
      </section>
      <Separator />
      <section className="grid gap-3">
       <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography as="h2" variant="label" tone="muted" weight="bold">
         {t("device.title")}
        </Typography>
        <Button
         type="button"
         variant="ghost"
         size="compact"
         aria-expanded={deviceInfoOpen}
         aria-controls="settings-device-metrics"
         onClick={() => setDeviceInfoOpen((value) => !value)}
        >
         {deviceInfoOpen ? t("device.hide") : t("device.show")}
         {deviceInfoOpen ? (
          <ChevronUp data-icon="inline-end" />
         ) : (
          <ChevronDown data-icon="inline-end" />
         )}
        </Button>
       </div>
       {deviceInfoOpen && isHydrated ? (
        <Card id="settings-device-metrics" variant="subtle" padding="md" className="grid gap-1.5">
         <Typography variant="caption" tone="muted">
          {t("device.description")}
         </Typography>
         <Typography variant="bodySmall">
          {t("device.reloads", { reloads: metrics.reloads, opens: metrics.opens })}
         </Typography>
         <Typography variant="bodySmall">
          {metrics.resumes
           ? t("device.resume", { ms: metrics.lastResumeMs, count: metrics.resumes })
           : t("device.noResume")}
         </Typography>
         <Typography variant="bodySmall">
          {metrics.ttsReads
           ? t("device.cache", {
              hits: metrics.ttsHits,
              reads: metrics.ttsReads,
              percent: Math.round((1000 * metrics.ttsHits) / metrics.ttsReads) / 10,
             })
           : t("device.noCache")}
         </Typography>
        </Card>
       ) : null}
      </section>
     </TabsContent>

     <TabsContent
      active={section === SettingsSectionSchema.enum.reading}
      className="grid gap-6 pt-5"
     >
      {readingSettings}
      <Separator />

      <ActionCard padding="md" asChild className="grid gap-3">
       <Link
        href="/tts"
        prefetch={false}
        className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
       >
        <IconTile tone="accent" size="sm">
         <Volume2 />
        </IconTile>
        <span className="grid min-w-0 gap-1">
         <Typography as="span" variant="cardTitle" tone="default" weight="bold">
          {shellT("navigation.items.tts")}
         </Typography>
         <Typography as="span" variant="bodySmall" tone="muted" leading="standard">
          {t("voiceStudio.description")}
         </Typography>
        </span>
        <Typography
         as="span"
         variant="label"
         tone="accent"
         weight="bold"
         className="col-start-2 sm:col-start-auto"
        >
         {t("management.open")}
        </Typography>
       </Link>
      </ActionCard>
     </TabsContent>

     <TabsContent active={section === SettingsSectionSchema.enum.ai} className="grid gap-6 pt-5">
      <AiSettingsWorkspace panelValue={aiPanelValue} dailyReadingSettings={dailyReadingSettings} />
     </TabsContent>

     {canManageContent ? (
      <TabsContent
       active={section === SettingsSectionSchema.enum.management}
       className="grid gap-6 pt-5"
      >
       <section className="grid gap-3">
        <SectionHeading title={t("management.title")} description={t("management.description")} />

        <div className="grid gap-3 lg:grid-cols-2">
         <ActionCard padding="lg" asChild className="grid gap-3">
          <Link href="/data-quality" prefetch={false}>
           <span className="flex min-w-0 items-center gap-3">
            <IconTile tone="accent" size="sm">
             <ShieldCheck />
            </IconTile>
            <span className="grid min-w-0 flex-1 gap-1">
             <Typography as="span" variant="cardTitle" tone="default" weight="bold">
              {shellT("navigation.items.dataQuality")}
             </Typography>
             <Typography as="span" variant="bodySmall" tone="muted" leading="standard">
              {t("management.dataQualityDescription")}
             </Typography>
            </span>
            <Typography as="span" variant="label" tone="accent" weight="bold">
             {t("management.open")}
            </Typography>
           </span>
          </Link>
         </ActionCard>

         <ActionCard padding="lg" asChild className="grid gap-3">
          <Link href="/api-docs" prefetch={false}>
           <span className="flex min-w-0 items-center gap-3">
            <IconTile tone="accent" size="sm">
             <PlugZap />
            </IconTile>
            <span className="grid min-w-0 flex-1 gap-1">
             <Typography as="span" variant="cardTitle" tone="default" weight="bold">
              {shellT("navigation.items.apiDocs")}
             </Typography>
             <Typography as="span" variant="bodySmall" tone="muted" leading="standard">
              {t("management.apiDescription")}
             </Typography>
            </span>
            <Typography as="span" variant="label" tone="accent" weight="bold">
             {t("management.open")}
            </Typography>
           </span>
          </Link>
         </ActionCard>
        </div>
       </section>
      </TabsContent>
     ) : null}
    </Tabs>
   </div>
  </PageContainer>
 );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
 return (
  <div className="grid min-w-0 max-w-3xl gap-1">
   <Typography as="h2" variant="sectionTitle" tone="default" weight="bold">
    {title}
   </Typography>
   <Typography as="p" variant="bodySmall" tone="muted" leading="standard">
    {description}
   </Typography>
  </div>
 );
}

function SettingsToggleRow({
 id,
 label,
 description,
 checked,
 onCheckedChange,
 tone,
}: {
 id: string;
 label: string;
 description: string;
 checked: boolean;
 onCheckedChange: (checked: boolean) => void;
 tone: ComponentProps<typeof Switch>["tone"];
}) {
 const descriptionId = `${id}-description`;

 return (
  <div className="flex min-h-11 min-w-0 items-center justify-between gap-4 py-2.5">
   <div className="grid min-w-0 gap-1">
    <Label htmlFor={id} variant="label" tone="default" weight="bold">
     {label}
    </Label>
    <Typography as="p" id={descriptionId} variant="bodySmall" tone="muted" leading="standard">
     {description}
    </Typography>
   </div>
   <Switch
    id={id}
    checked={checked}
    onCheckedChange={onCheckedChange}
    aria-describedby={descriptionId}
    tone={tone}
   />
  </div>
 );
}
