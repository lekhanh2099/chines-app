import { describe, expect, it } from "vitest";

import {
 filterNavigationGroupsForContentCapability,
 navigationGroups,
 navigationItems,
} from "./navigation-config";

describe("navigation configuration", () => {
 it("groups every primary destination exactly once", () => {
  const groupedItemIds = navigationGroups.flatMap((group) =>
   group.sections.flatMap((section) => section.itemIds),
  );
  // Compatibility items stay registered but are intentionally left out of every group.
  const compatibilityItemIds = new Set(["readerCourse", "readerPractice", "readerMock"]);
  const primaryItemIds = Object.keys(navigationItems).filter(
   (itemId) => itemId !== "settings" && !compatibilityItemIds.has(itemId),
  );

  expect(new Set(groupedItemIds).size).toBe(groupedItemIds.length);
  expect(groupedItemIds.toSorted()).toEqual(primaryItemIds.toSorted());
 });

 it("keeps the approved top-level information architecture", () => {
  expect(navigationGroups.map((group) => group.id)).toEqual(["learning", "personal"]);
  expect(
   navigationGroups.every((group) => group.sections.every((section) => section.itemIds.length > 0)),
  ).toBe(true);
 });

 it("places HTML files with the primary learning destinations", () => {
  expect(
   navigationGroups[0]?.sections.find((section) => section.id === "learning-more")?.itemIds,
  ).toEqual(["humanities", "htmlArtifacts"]);
  expect(navigationGroups[1]?.sections.flatMap((section) => section.itemIds)).not.toContain(
   "htmlArtifacts",
  );
 });

 it("keeps high-priority notes with the primary learning destinations", () => {
  expect(navigationGroups[0]?.sections[0]?.itemIds).toEqual([
   "home",
   "lessons",
   "skillsHub",
   "reader",
  ]);
  expect(navigationGroups[0]?.sections[1]).toMatchObject({
   id: "learning-reference",
   collapsible: false,
   labelled: true,
   itemIds: ["notes", "radicals", "inspector"],
  });
 });

 it("groups all skills destinations under the skills hub aliases", () => {
  expect(navigationItems.skillsHub.href).toBe("/skills");
  expect(navigationItems.skillsHub.aliases).toEqual([
   "/shadowing",
   "/speaking-drills",
   "/daily-reading",
   "/conversation",
   "/dictation",
   "/exam-hub",
  ]);
  expect(Object.hasOwn(navigationItems, "dailyReading")).toBe(false);
  expect(Object.hasOwn(navigationItems, "speakingDrills")).toBe(false);
  expect(Object.hasOwn(navigationItems, "dictation")).toBe(false);
  expect(Object.hasOwn(navigationItems, "conversation")).toBe(false);
  expect(Object.hasOwn(navigationItems, "examHub")).toBe(false);
 });

 it("keeps reading and HSK destinations inside the learning journey", () => {
  expect(navigationGroups[0]?.sections[0]?.itemIds).toContain("reader");
  expect(navigationGroups[0]?.sections[0]?.itemIds).toContain("skillsHub");
  expect(
   navigationGroups[0]?.sections.find((section) => section.id === "hsk-reading")?.itemIds,
  ).toEqual(["hskReading", "hskGrammar"]);
 });

 it("exposes the four extended textbooks while retaining the lesson library aliases", () => {
  expect(
   navigationGroups[0]?.sections.find((section) => section.id === "textbooks")?.itemIds,
  ).toEqual(["businessChinese", "chineseBridge", "readingComprehension", "spokenChinese"]);
  expect(navigationItems.lessons.href).toBe("/hanzihome");
  expect(navigationItems.lessons.aliases).toEqual([
   navigationItems.businessChinese.href,
   navigationItems.chineseBridge.href,
   navigationItems.readingComprehension.href,
   navigationItems.spokenChinese.href,
  ]);
 });

 it("keeps personal destinations together without a separate system group", () => {
  expect(navigationGroups[1]?.sections[0]?.itemIds).toEqual(["personalLearning", "notebook"]);
  expect(navigationGroups[1]?.sections).toHaveLength(1);
  expect(navigationGroups.some((group) => group.id === "system")).toBe(false);
  expect(navigationGroups.some((group) => group.id === "practice")).toBe(false);
 });

 it("keeps Settings-owned destinations out of global navigation", () => {
  expect(Object.hasOwn(navigationItems, "dataQuality")).toBe(false);
  expect(Object.hasOwn(navigationItems, "apiDocs")).toBe(false);
  expect(Object.hasOwn(navigationItems, "tts")).toBe(false);
  expect(Object.hasOwn(navigationItems, "translationStudio")).toBe(false);
  expect(Object.hasOwn(navigationItems, "memoryTips")).toBe(false);
  expect(Object.hasOwn(navigationItems, "learningLoop")).toBe(false);
  expect(navigationItems.settings.aliases).toEqual(["/tts", "/data-quality", "/api-docs"]);
 });

 it("uses canonical Reader and HSK destinations while retaining the legacy HSK path", () => {
  expect(navigationItems.reader.href).toBe("/reader");
  expect(navigationItems.readerCourse.href).toBe("/reader/course");
  expect(navigationItems.readerPractice.href).toBe("/reader/practice");
  expect(navigationItems.readerMock.href).toBe("/reader/mock");
  expect(navigationItems.hskReading.href).toBe("/hsk");
  expect(navigationItems.hskReading.aliases).toContain("/reader/hsk");
  expect(navigationItems.hskGrammar.href).toBe("/hsk/grammar");
  expect(navigationItems.businessChinese.href).toBe("/hsk/han-thuong-mai");
  expect(navigationItems.chineseBridge.href).toBe("/hsk/nhip-cau-han-ngu");
  expect(navigationItems.readingComprehension.href).toBe("/hsk/doc-hieu");
  expect(navigationItems.spokenChinese.href).toBe("/hsk/khau-ngu-tc1");
 });

 it("hides engineering destinations without the HanziHome content capability", () => {
  const visibleItemIds = filterNavigationGroupsForContentCapability(false).flatMap((group) =>
   group.sections.flatMap((section) => section.itemIds),
  );

  expect(visibleItemIds).not.toContain("htmlArtifacts");
 });

 it("keeps engineering destinations available to content editors", () => {
  const visibleItemIds = filterNavigationGroupsForContentCapability(true).flatMap((group) =>
   group.sections.flatMap((section) => section.itemIds),
  );

  expect(visibleItemIds).toContain("htmlArtifacts");
 });
});
