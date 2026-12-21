import { defaultDailyReadingSourceIds } from "@/features/daily-reading/source/daily-reading-source-catalog";
import { defaultDailyReadingAgentPromptTemplate } from "@/features/daily-reading/model/daily-reading-agent-prompt";
import { DAILY_READING_PUBLISH_HOUR } from "@/features/daily-reading/model/daily-reading.scheduler";
import type { LegacyDailyReadingSettings } from "@/features/daily-reading/model/daily-reading-legacy.schemas";
import { dailyReadingTopicSchema } from "@/features/daily-reading/model/daily-reading.schemas";
import {
 dailyReadingSettingsSchema,
 type DailyReadingLegacySettings,
 type DailyReadingPreviousSettings,
 type DailyReadingSettings,
} from "@/features/daily-reading/model/daily-reading.schemas";

export const defaultDailyReadingSettings: DailyReadingSettings = dailyReadingSettingsSchema.parse({
 schemaVersion: "2.2.0",
 autoCaptureEnabled: false,
 captureTime: {
  hour: DAILY_READING_PUBLISH_HOUR,
  minute: 0,
 },
 freshnessDays: 14,
 selectedTopics: [...dailyReadingTopicSchema.options],
 selectedSources: [...defaultDailyReadingSourceIds],
 preferredLength: "any",
 preferTopicDiversity: true,
 avoidRecentlyRead: true,
 noMatchBehavior: "skip-day",
 targetLevel: "HSK5",
 autoEnrichmentEnabled: false,
 translationEnabled: true,
 vocabularyEnabled: true,
 grammarEnabled: false,
 questionsEnabled: false,
 vocabularyCount: 12,
 grammarCount: 4,
 questionsCount: 6,
 agentPromptTemplate: defaultDailyReadingAgentPromptTemplate,
});

export function migratePreviousDailyReadingSettings(
 settings: DailyReadingPreviousSettings,
): DailyReadingSettings {
 return dailyReadingSettingsSchema.parse({
  ...defaultDailyReadingSettings,
  captureTime: settings.captureTime,
  freshnessDays: settings.freshnessDays,
  selectedTopics: settings.selectedTopics,
  selectedSources: settings.selectedSources,
  preferredLength: settings.preferredLength,
  preferTopicDiversity: settings.preferTopicDiversity,
  avoidRecentlyRead: settings.avoidRecentlyRead,
  noMatchBehavior: settings.noMatchBehavior,
  targetLevel: settings.targetLevel,
  vocabularyCount: settings.vocabularyCount,
  grammarCount: settings.grammarCount,
  questionsCount: settings.questionsCount,
 });
}

export function migrateDailyReadingSettings(
 settings: DailyReadingLegacySettings,
): DailyReadingSettings {
 return dailyReadingSettingsSchema.parse({
  ...defaultDailyReadingSettings,
  captureTime: settings.captureTime,
  freshnessDays: settings.freshnessDays,
  selectedTopics: settings.selectedTopics,
  selectedSources: settings.selectedSources,
  preferredLength: settings.preferredLength,
  preferTopicDiversity: settings.preferTopicDiversity,
  avoidRecentlyRead: settings.avoidRecentlyRead,
  noMatchBehavior: settings.noMatchBehavior,
  targetLevel: settings.targetLevel,
 });
}

export function migrateLegacyDailyReadingSettings(
 settings: LegacyDailyReadingSettings,
): DailyReadingSettings {
 return dailyReadingSettingsSchema.parse({
  ...defaultDailyReadingSettings,
  targetLevel: settings.preferredLevel,
 });
}
