import { createStore } from "@tanstack/react-store";

import { readSkillVisits, writeSkillVisits, type SkillVisits } from "../local/skill-visits-storage";
import type { SkillsHubSectionConfig } from "../skills-hub-sections";

type SkillVisitsState = { userId: string; visits: SkillVisits };
const signedOut: SkillVisitsState = { userId: "", visits: {} };

/** The visits of the signed-in learner. `SkillVisitAgent` fills it on every page. */
export const skillVisitsStore = createStore(signedOut);

export function openSkillVisits(userId: string) {
 skillVisitsStore.setState(() => ({ userId, visits: readSkillVisits(userId) }));
}

export function closeSkillVisits() {
 skillVisitsStore.setState(() => signedOut);
}

/** The address to come back to: the page and the item, without anything else from the query. */
export function skillVisitHref(
 { itemParams }: Pick<SkillsHubSectionConfig, "itemParams">,
 pathname: string,
 search: string,
) {
 const item = new URLSearchParams(
  [...new URLSearchParams(search)].filter(([name]) => itemParams.includes(name)),
 );
 return item.size > 0 ? `${pathname}?${item}` : pathname;
}

export function recordSkillVisit(
 userId: string,
 sectionId: SkillsHubSectionConfig["id"],
 href: string,
) {
 // Read again, because another tab may have written since.
 const visits = {
  ...readSkillVisits(userId),
  [sectionId]: { at: new Date().toISOString(), href },
 };
 writeSkillVisits(userId, visits);
 // The end of a playback can come after its learner signed out.
 skillVisitsStore.setState((state) => (state.userId === userId ? { userId, visits } : state));
}
