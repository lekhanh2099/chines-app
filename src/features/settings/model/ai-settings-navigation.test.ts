import { describe, expect, it } from "vitest";

import { resolveAiSettingsPanel } from "./ai-settings-navigation";

describe("resolveAiSettingsPanel", () => {
 it("keeps streamlined AI settings panels addressable and maps legacy panels cleanly", () => {
  expect(resolveAiSettingsPanel("providers")).toBe("providers");
  expect(resolveAiSettingsPanel("conversation")).toBe("conversation");
  expect(resolveAiSettingsPanel("daily-reading")).toBe("daily-reading");
  expect(resolveAiSettingsPanel("tasks")).toBe("providers");
  expect(resolveAiSettingsPanel("usage")).toBe("providers");
  expect(resolveAiSettingsPanel("advanced")).toBe("providers");
 });

 it("defaults to API keys and tasks for missing or invalid panel values", () => {
  expect(resolveAiSettingsPanel(undefined)).toBe("providers");
  expect(resolveAiSettingsPanel("reader")).toBe("providers");
 });
});
