import { describe, expect, it } from "vitest";

import { defaultDailyReadingSourceIds } from "@/features/daily-reading/source/daily-reading-source-catalog";
import { legacyDailyReadingSettingsSchema } from "@/features/daily-reading/model/daily-reading-legacy.schemas";
import {
 dailyReadingSettingsSchema,
 dailyReadingTopicSchema,
} from "@/features/daily-reading/model/daily-reading.schemas";
import {
 defaultDailyReadingSettings,
 migrateLegacyDailyReadingSettings,
 migratePreviousDailyReadingSettings,
} from "@/features/daily-reading/model/daily-reading.settings";
import { dailyReadingPreviousSettingsSchema } from "@/features/daily-reading/model/daily-reading.schemas";

describe("Daily Reading settings", () => {
 it("defaults to manual fetch and manual agent workflow without automatic capture or enrichment", () => {
  expect(defaultDailyReadingSettings.schemaVersion).toBe("2.2.0");
  expect(defaultDailyReadingSettings.autoCaptureEnabled).toBe(false);
  expect(defaultDailyReadingSettings.captureTime).toEqual({ hour: 10, minute: 0 });
  expect(defaultDailyReadingSettings.freshnessDays).toBe(14);
  expect(defaultDailyReadingSettings.selectedTopics).toEqual(dailyReadingTopicSchema.options);
  expect(defaultDailyReadingSettings.selectedSources).toEqual(defaultDailyReadingSourceIds);
  expect(defaultDailyReadingSettings.preferredLength).toBe("any");
  expect(defaultDailyReadingSettings.preferTopicDiversity).toBe(true);
  expect(defaultDailyReadingSettings.avoidRecentlyRead).toBe(true);
  expect(defaultDailyReadingSettings.noMatchBehavior).toBe("skip-day");
  expect(defaultDailyReadingSettings.targetLevel).toBe("HSK5");
  expect(defaultDailyReadingSettings.autoEnrichmentEnabled).toBe(false);
  expect(defaultDailyReadingSettings.agentPromptTemplate).toContain("{{jsonSchema}}");
  expect(defaultDailyReadingSettings.agentPromptTemplate).toContain("{{paragraphs}}");
 });

 it("migrates previous 2.1.0 settings to 2.2.0 with auto capture and auto enrichment disabled", () => {
  const previous = dailyReadingPreviousSettingsSchema.parse({
   schemaVersion: "2.1.0",
   autoCaptureEnabled: true,
   captureTime: { hour: 10, minute: 0 },
   freshnessDays: 7,
   selectedTopics: ["culture"],
   selectedSources: ["chinanews"],
   preferredLength: "short",
   preferTopicDiversity: true,
   avoidRecentlyRead: true,
   noMatchBehavior: "skip-day",
   targetLevel: "HSK6",
   autoEnrichmentEnabled: true,
   translationEnabled: true,
   vocabularyEnabled: true,
   grammarEnabled: true,
   questionsEnabled: true,
   vocabularyCount: 15,
   grammarCount: 4,
   questionsCount: 6,
  });
  const migrated = migratePreviousDailyReadingSettings(previous);

  expect(migrated.schemaVersion).toBe("2.2.0");
  expect(migrated.autoCaptureEnabled).toBe(false);
  expect(migrated.autoEnrichmentEnabled).toBe(false);
  expect(migrated.targetLevel).toBe("HSK6");
  expect(migrated.vocabularyCount).toBe(15);
  expect(migrated.freshnessDays).toBe(7);
  expect(migrated.selectedTopics).toEqual(["culture"]);
  expect(migrated.agentPromptTemplate).toBe(defaultDailyReadingSettings.agentPromptTemplate);
 });

 it("migrates legacy 1.0.0 settings while keeping manual defaults", () => {
  const legacy = legacyDailyReadingSettingsSchema.parse({
   schemaVersion: "1.0.0",
   autoGenerateEnabled: true,
   preferredLevel: "HSK6",
  });
  const migrated = migrateLegacyDailyReadingSettings(legacy);

  expect(migrated.autoCaptureEnabled).toBe(false);
  expect(migrated.autoEnrichmentEnabled).toBe(false);
  expect(migrated.targetLevel).toBe("HSK6");
  expect(migrated.captureTime).toEqual({ hour: 10, minute: 0 });
  expect(migrated.freshnessDays).toBe(14);
  expect(dailyReadingSettingsSchema.parse(migrated)).toEqual(migrated);
 });

 it("rejects empty, duplicate or invalid collection preferences", () => {
  expect(
   dailyReadingSettingsSchema.safeParse({
    ...defaultDailyReadingSettings,
    selectedTopics: [],
   }).success,
  ).toBe(false);
  expect(
   dailyReadingSettingsSchema.safeParse({
    ...defaultDailyReadingSettings,
    selectedSources: ["xinhua", "xinhua"],
   }).success,
  ).toBe(false);
  expect(
   dailyReadingSettingsSchema.safeParse({
    ...defaultDailyReadingSettings,
    captureTime: { hour: 24, minute: 0 },
   }).success,
  ).toBe(false);
 });
});
