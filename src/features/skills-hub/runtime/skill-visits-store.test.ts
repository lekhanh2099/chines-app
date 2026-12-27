import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findSkillsHubSection } from "../skills-hub-sections";
import {
 closeSkillVisits,
 openSkillVisits,
 recordSkillVisit,
 skillVisitHref,
 skillVisitsStore,
} from "./skill-visits-store";

beforeEach(() => {
 const stored = new Map<string, string>();
 vi.stubGlobal("window", {
  localStorage: {
   getItem: (key: string) => stored.get(key) ?? null,
   setItem: (key: string, value: string) => void stored.set(key, value),
  },
 });
});
afterEach(() => {
 closeSkillVisits();
 vi.unstubAllGlobals();
});

describe("skill visits", () => {
 it("remembers the open item and nothing else of the address", () => {
  const section = findSkillsHubSection("/speaking-drills");
  if (!section) throw new Error("The section is missing");
  expect(skillVisitHref(section, "/speaking-drills", "topic=gt-b3-c1&text=private")).toBe(
   "/speaking-drills?topic=gt-b3-c1",
  );
  expect(skillVisitHref(section, "/speaking-drills", "text=private")).toBe("/speaking-drills");
 });

 it("finds the section of a page below it, and none for other pages", () => {
  expect(findSkillsHubSection("/skills/nghe-han-ngu-3/5")?.id).toBe("listeningQ3");
  expect(findSkillsHubSection("/skills")).toBeUndefined();
  expect(findSkillsHubSection("/conversations")).toBeUndefined();
 });

 it("keeps the visits of each learner apart", () => {
  openSkillVisits("a");
  recordSkillVisit("a", "conversation", "/conversation");
  expect(skillVisitsStore.state.visits.conversation?.href).toBe("/conversation");

  closeSkillVisits();
  // A playback that ends with the session is stored, but not shown to the next learner.
  recordSkillVisit("a", "passiveListening", "/skills/nghe-thu-dong");
  expect(skillVisitsStore.state.visits).toEqual({});
  openSkillVisits("b");
  expect(skillVisitsStore.state.visits).toEqual({});
  openSkillVisits("a");
  expect(Object.keys(skillVisitsStore.state.visits)).toEqual(["conversation", "passiveListening"]);
 });
});
