"use client";

import { useSelector } from "@tanstack/react-store";
import {
 BookOpen,
 ChevronDown,
 ChevronLeft,
 ChevronRight,
 ChevronUp,
 CircleUserRound,
 KeyRound,
 MessageCircle,
 Newspaper,
 Settings,
 ShieldCheck,
 type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import {
 SidePanel,
 SidePanelGroup,
 SidePanelLinkRow,
 SidePanelMiniDivider,
 SidePanelMiniLink,
} from "@/components/layout/workspace/side-panel";
import { useOptionalClientSession } from "@/components/providers/QueryProvider";
import { SettingsRow, SettingsRowGroup } from "@/components/patterns/settings-row";
import { Button } from "@/components/ui/actions/button";
import { Card } from "@/components/ui/layout/card";
import { Switch } from "@/components/ui/forms/switch";
import { Typography } from "@/components/ui/display/typography";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { readStudyMetrics } from "@/lib/storage/storage-persistence";
import { focusModeStore } from "@/stores/shell/focus-mode-store";

import { AiSettingsWorkspace } from "./AiSettingsWorkspace";
import { AccountSettingsSection } from "./components/AccountSettingsSection";
import { AppearanceSettingsSection } from "./components/AppearanceSettingsSection";
import { AiSettingsPanelSchema, resolveAiSettingsPanel } from "./model/ai-settings-navigation";

const SettingsSectionSchema = z.enum(["app", "account", "reading", "ai", "management"]);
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

type SettingsDestination = {
 href: string;
 label: string;
 icon: LucideIcon;
 active: boolean;
};

type SettingsDestinationGroup = {
 key: string;
 title?: string;
 destinations: SettingsDestination[];
};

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

 const aiT = useTranslations("AiSettings.tabs");
 const aiPanel = resolveAiSettingsPanel(aiPanelValue);
 // Below `md` the bare /settings route is the list of sections; a chosen section replaces it.
 const showsIndex = sectionValue === undefined;
 const groups: SettingsDestinationGroup[] = [
  {
   key: SettingsSectionSchema.enum.app,
   destinations: [
    {
     href: "/settings?section=app",
     label: t("tabs.app"),
     icon: Settings,
     active: section === SettingsSectionSchema.enum.app,
    },
    {
     href: "/settings?section=account",
     label: t("tabs.account"),
     icon: CircleUserRound,
     active: section === SettingsSectionSchema.enum.account,
    },
    {
     href: "/settings?section=reading",
     label: t("tabs.reading"),
     icon: BookOpen,
     active: section === SettingsSectionSchema.enum.reading,
    },
   ],
  },
  {
   key: SettingsSectionSchema.enum.ai,
   title: t("tabs.ai"),
   destinations: [
    { panel: AiSettingsPanelSchema.enum.providers, label: aiT("providers"), icon: KeyRound },
    {
     panel: AiSettingsPanelSchema.enum.conversation,
     label: aiT("conversation"),
     icon: MessageCircle,
    },
    {
     panel: AiSettingsPanelSchema.enum["daily-reading"],
     label: aiT("dailyReading"),
     icon: Newspaper,
    },
   ].map(({ panel, label, icon }) => ({
    href: `/settings?section=ai&panel=${panel}`,
    label,
    icon,
    active: section === SettingsSectionSchema.enum.ai && aiPanel === panel,
   })),
  },
  ...(canManageContent
   ? [
      {
       key: SettingsSectionSchema.enum.management,
       title: t("tabs.management"),
       destinations: [
        {
         href: "/settings?section=management",
         label: t("management.title"),
         icon: ShieldCheck,
         active: section === SettingsSectionSchema.enum.management,
        },
       ],
      },
     ]
   : []),
 ];

 return (
  <div data-page className="flex min-h-full w-full min-w-0 flex-col">
   <Typography as="h1" variant="pageTitle" className="sr-only">
    {t("title")}
   </Typography>
   <div className="grid w-full min-w-0 flex-1 px-3 py-3 sm:px-4 md:grid-cols-[auto_minmax(0,1fr)] md:p-0">
    {showsIndex ? <SettingsIndex groups={groups} label={t("tabs.aria")} /> : null}
    <SidePanel
     panelId="settings"
     label={t("title")}
     sticky
     className="hidden md:flex"
     mini={
      <nav aria-label={t("tabs.aria")} className="flex flex-col items-center gap-1">
       {groups.map((group, index) => (
        <Fragment key={group.key}>
         {index > 0 ? <SidePanelMiniDivider /> : null}
         {group.destinations.map(({ href, label, icon: Icon, active }) => (
          <SidePanelMiniLink key={href} href={href} label={label} active={active}>
           <Icon />
          </SidePanelMiniLink>
         ))}
        </Fragment>
       ))}
      </nav>
     }
    >
     <nav aria-label={t("tabs.aria")}>
      {groups.map((group) => (
       <SidePanelGroup key={group.key} label={group.title}>
        {group.destinations.map(({ href, label, icon: Icon, active }) => (
         <SidePanelLinkRow key={href} href={href} leading={<Icon />} active={active}>
          {label}
         </SidePanelLinkRow>
        ))}
       </SidePanelGroup>
      ))}
     </nav>
    </SidePanel>

    <div
     className={cn(
      "min-w-0 max-w-4xl content-start gap-6 md:px-8 md:py-5 xl:px-12",
      showsIndex ? "hidden md:grid" : "grid",
     )}
    >
     <Button
      variant="ghost"
      size="touch"
      align="start"
      asChild
      className="justify-self-start md:hidden"
     >
      <Link href="/settings" scroll={false}>
       <ChevronLeft data-icon="inline-start" />
       {t("tabs.back")}
      </Link>
     </Button>

     {section === SettingsSectionSchema.enum.app ? (
      <>
       <SectionHeading title={t("tabs.app")} />
       <AppearanceSettingsSection />

       <SettingsRowGroup title={t("learningBehavior.title")}>
        <SettingsRow
         label={t("learningBehavior.focusMode")}
         description={t("learningBehavior.focusModeDescription")}
         controlId="focus-mode"
        >
         <Switch
          id="focus-mode"
          checked={isHydrated && focusModeEnabled}
          onCheckedChange={(enabled) => {
           if (enabled && !focusModeEnabled) {
            toast.warning(t("learningBehavior.focusModeEnabled"), { duration: 5200 });
           }
           setFocusModeEnabled(enabled);
          }}
          aria-describedby="focus-mode-description"
          tone="warning"
         />
        </SettingsRow>
       </SettingsRowGroup>

       <div className="grid gap-3">
        <SettingsRowGroup title={t("device.group")}>
         <SettingsRow label={t("device.title")} description={t("device.description")}>
          <Button
           type="button"
           variant="outline"
           size="toolbar"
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
         </SettingsRow>
        </SettingsRowGroup>
        {deviceInfoOpen && isHydrated ? (
         <Card id="settings-device-metrics" variant="subtle" padding="md" className="grid gap-1.5">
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
       </div>
      </>
     ) : null}

     {section === SettingsSectionSchema.enum.account ? (
      <>
       <SectionHeading title={t("tabs.account")} />
       <AccountSettingsSection />
      </>
     ) : null}

     {section === SettingsSectionSchema.enum.reading ? (
      <>
       {readingSettings}
       <SettingsRowGroup>
        <SettingsLinkRow
         href="/tts"
         label={shellT("navigation.items.tts")}
         description={t("voiceStudio.description")}
         action={t("management.open")}
        />
       </SettingsRowGroup>
      </>
     ) : null}

     {section === SettingsSectionSchema.enum.ai ? (
      <AiSettingsWorkspace panelValue={aiPanelValue} dailyReadingSettings={dailyReadingSettings} />
     ) : null}

     {section === SettingsSectionSchema.enum.management ? (
      <>
       <SectionHeading title={t("management.title")} description={t("management.description")} />
       <SettingsRowGroup>
        <SettingsLinkRow
         href="/data-quality"
         label={shellT("navigation.items.dataQuality")}
         description={t("management.dataQualityDescription")}
         action={t("management.open")}
        />
        <SettingsLinkRow
         href="/api-docs"
         label={shellT("navigation.items.apiDocs")}
         description={t("management.apiDescription")}
         action={t("management.open")}
        />
       </SettingsRowGroup>
      </>
     ) : null}
    </div>
   </div>
  </div>
 );
}

/** Below `md`, the bare /settings route: every section as a list, each opening its own page. */
function SettingsIndex({ groups, label }: { groups: SettingsDestinationGroup[]; label: string }) {
 return (
  <nav aria-label={label} className="grid min-w-0 content-start gap-4 md:hidden">
   {groups.map((group) => (
    <div key={group.key} className="grid min-w-0 gap-1">
     {group.title ? (
      <Typography as="p" variant="caption" tone="muted" weight="semibold" className="px-3 py-1">
       {group.title}
      </Typography>
     ) : null}
     <div className="grid min-w-0 gap-0.5 rounded-xl bg-surface-raised p-1 shadow-tactile-card">
      {group.destinations.map(({ href, label: destinationLabel, icon: Icon }) => (
       <Button
        key={href}
        variant="tactileNav"
        size="touch"
        align="start"
        asChild
        className="w-full min-w-0"
       >
        <Link href={href} scroll={false}>
         <Icon aria-hidden="true" />
         <span className="min-w-0 flex-1 truncate">{destinationLabel}</span>
         <ChevronRight aria-hidden="true" />
        </Link>
       </Button>
      ))}
     </div>
    </div>
   ))}
  </nav>
 );
}

function SettingsLinkRow({
 href,
 label,
 description,
 action,
}: {
 href: string;
 label: string;
 description: string;
 action: string;
}) {
 return (
  <SettingsRow label={label} description={description}>
   <Button variant="outline" size="toolbar" asChild>
    <Link href={href} prefetch={false} aria-label={`${action} ${label}`}>
     {action}
    </Link>
   </Button>
  </SettingsRow>
 );
}

function SectionHeading({ title, description }: { title: string; description?: string }) {
 return (
  <div className="grid min-w-0 gap-1">
   <Typography as="h2" variant="sectionTitle" tone="default" weight="bold">
    {title}
   </Typography>
   {description ? (
    <Typography as="p" variant="bodySmall" tone="muted" leading="standard">
     {description}
    </Typography>
   ) : null}
  </div>
 );
}
