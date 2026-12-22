import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { appLocales } from "@/i18n/config";
import { loadAppMessages } from "@/i18n/messages";

import { THEME_BOOTSTRAP_SCRIPT, ThemePaletteSchema } from "./theme-contract";

const globalsCss = fs.readFileSync(path.join(process.cwd(), "src/app/globals.css"), "utf8");
const paletteCss = fs.readFileSync(path.join(process.cwd(), "src/app/theme-palettes.css"), "utf8");
const surfaceCss = fs.readFileSync(path.join(process.cwd(), "src/app/surface-system.css"), "utf8");
const buttonSource = fs.readFileSync(
 path.join(process.cwd(), "src/components/ui/actions/button.tsx"),
 "utf8",
);
const cardSource = fs.readFileSync(
 path.join(process.cwd(), "src/components/ui/layout/card.tsx"),
 "utf8",
);

const forbiddenPaletteFoundationProperties = [
 "--background:",
 "--card:",
 "--popover:",
 "--bg-card:",
 "--bg-subtle:",
 "--bg-elevated:",
 "--border-default:",
];

const percentageColorRecipe = /(?:color-mix\([^\n]*%|hsla?\([^\n]*%)/;
const decorativeGradient = /(?:linear-gradient|radial-gradient|conic-gradient)\(/;

describe("single UI style", () => {
 it("ignores a stored style preference from the retired Classic interface", () => {
  expect(THEME_BOOTSTRAP_SCRIPT).not.toContain("ui-style");
  for (const css of [globalsCss, paletteCss, surfaceCss]) {
   expect(css).not.toContain("data-ui-style");
  }
 });

 it("registers the shell canvas and elevation in both modes and every palette", () => {
  expect(globalsCss).toContain("--color-shell-canvas: var(--theme-shell-canvas);");
  for (const role of ["shell", "pill", "dock", "card", "inset"]) {
   expect(globalsCss).toContain(`--shadow-tactile-${role}: var(--theme-shadow-tactile-${role});`);
   expect(globalsCss.split(`--theme-shadow-tactile-${role}:`)).toHaveLength(3);
  }
  for (const mode of ["light", "dark"]) {
   for (const palette of ThemePaletteSchema.options.filter((value) => value !== "editorial")) {
    const selector = `[data-theme="${mode}"][data-palette="${palette}"] {`;
    expect(paletteCss.split(selector)[1]?.split("}")[0], selector).toContain(
     "--theme-shell-canvas:",
    );
   }
  }
 });
});

describe("theme palette contract", () => {
 it("keeps palette copy complete in every locale, including the tea compatibility palette", async () => {
  expect(ThemePaletteSchema.options).toContain("tea");

  for (const locale of appLocales) {
   const { palettes } = (await loadAppMessages(locale)).Settings.appearance;
   for (const palette of ThemePaletteSchema.options) {
    expect(palettes[palette].label.length, `${locale}:${palette}`).toBeGreaterThan(0);
    expect(palettes[palette].description.length, `${locale}:${palette}`).toBeGreaterThan(0);
   }
  }
 });

 it("defines every persisted palette for both light and dark modes", () => {
  for (const palette of ThemePaletteSchema.options) {
   for (const theme of ["light", "dark"]) {
    const selector = `[data-theme="${theme}"][data-palette="${palette}"]`;
    expect(paletteCss).toContain(selector);
   }
  }
 });

 it("ports the Hanzi Studio Editorial Study Workspace foundation", () => {
  expect(globalsCss).toContain("--theme-background: oklch(0.988 0.003 255)");
  expect(globalsCss).toContain("--theme-surface: oklch(0.992 0.003 255)");
  expect(globalsCss).toContain("--theme-reading-canvas: oklch(0.988 0.003 255)");
  expect(globalsCss).toContain("--theme-primary: oklch(0.565 0.205 258)");
  expect(globalsCss).toContain("--theme-accent: oklch(0.58 0.155 188)");
  expect(globalsCss).toContain("--theme-background: oklch(0.172 0.018 264)");
  expect(globalsCss).toContain("--theme-primary: oklch(0.72 0.17 258)");
 });

 it("keeps the dark Editorial surface steps soft", () => {
  expect(globalsCss).toContain("--theme-surface: oklch(0.182 0.02 264);");
  expect(globalsCss).toContain("--theme-surface-raised: oklch(0.228 0.024 264);");
  expect(globalsCss).toContain("--theme-surface-muted: oklch(0.215 0.022 264);");
  expect(globalsCss).toContain("--theme-surface-hover: oklch(0.258 0.026 264);");
 });

 it("registers a quieter border token in both modes and every palette override", () => {
  expect(globalsCss).toContain("--color-border-subtle: var(--theme-border-subtle);");
  expect(globalsCss).toContain("--theme-border-subtle: oklch(0.892 0.009 255);");
  expect(globalsCss).toContain("--theme-border-subtle: oklch(0.277 0.022 264);");

  for (const css of [globalsCss, paletteCss]) {
   for (const block of css.split("}").filter((block) => block.includes("--theme-border:"))) {
    const channels = /--theme-border: oklch\(([\d.]+) [\d.]+ [\d.]+\);/.exec(block);
    const subtleChannels = /--theme-border-subtle: oklch\(([\d.]+) [\d.]+ [\d.]+\);/.exec(block);
    expect(channels?.[1]).toBeDefined();
    expect(subtleChannels?.[1]).toBeDefined();
    if (block.includes('[data-theme="dark"]')) {
     expect(Number(subtleChannels?.[1])).toBeLessThan(Number(channels?.[1]));
    } else {
     expect(Number(subtleChannels?.[1])).toBeGreaterThan(Number(channels?.[1]));
    }
   }
  }
 });

 it("keeps palettes on source semantic theme roles instead of redefining app foundations", () => {
  expect(paletteCss).toContain("--theme-background:");
  expect(paletteCss).toContain("--theme-primary:");
  expect(paletteCss).toContain("--theme-primary-soft:");
  expect(paletteCss).toContain("--theme-accent:");

  for (const property of forbiddenPaletteFoundationProperties) {
   expect(paletteCss).not.toContain(property);
  }
 });

 it("uses explicit numeric theme colors with no percentage recipes or decorative gradients", () => {
  for (const css of [globalsCss, paletteCss, surfaceCss]) {
   expect(css).not.toMatch(percentageColorRecipe);
   expect(css).not.toMatch(decorativeGradient);
  }
 });

 it("resolves the app through one Hanzi Studio semantic surface ladder", () => {
  expect(surfaceCss).toContain("--surface-canvas: var(--theme-background)");
  expect(surfaceCss).toContain("--surface-base: var(--theme-surface)");
  expect(surfaceCss).toContain("--surface-subtle: var(--theme-surface-muted)");
  expect(surfaceCss).toContain("--surface-raised: var(--theme-surface-raised)");
  expect(surfaceCss).toContain("--surface-hover: var(--theme-surface-hover)");
  expect(surfaceCss).toContain("--surface-selected: var(--theme-primary-soft)");
  expect(surfaceCss).toContain("--surface-selected-border: var(--theme-primary)");
  expect(surfaceCss).toContain("--bg-primary: var(--surface-canvas)");
  expect(surfaceCss).toContain("--bg-card: var(--surface-base)");
  expect(surfaceCss).toContain("--bg-subtle: var(--surface-subtle)");
  expect(surfaceCss).toContain("--study-surface: var(--surface-base)");
  expect(surfaceCss).toContain("--study-surface-muted: var(--surface-subtle)");
  expect(surfaceCss).toContain("--study-chip-accent-bg: var(--surface-selected)");
 });

 it("keeps Card variants on the shared source surface ladder", () => {
  expect(cardSource).toContain('"border-border-subtle bg-surface-raised shadow-tactile-card"');
  expect(cardSource).toContain(
   'elevated: "border-border-default bg-surface-raised shadow-tactile-shell"',
  );
  expect(cardSource).toContain('"border-border-subtle bg-surface-muted/85 shadow-tactile-card"');
  expect(cardSource).toContain("hover:bg-surface-hover");
  expect(cardSource).not.toContain("themedCardSurface");
 });

 it("themes active navigation through the selected source role", () => {
  expect(surfaceCss).toContain(".app-active-item");
  expect(surfaceCss).toContain("background: var(--surface-selected)");
  expect(surfaceCss).toContain("color: var(--theme-primary)");
 });

 it("limits theme animation to structural surfaces and respects reduced motion", () => {
  expect(surfaceCss).toContain("[data-theme-transitioning] *");
  expect(surfaceCss).toContain("transition-duration: 0ms !important");
  expect(surfaceCss).toContain("transition-duration: 140ms !important");
  expect(surfaceCss).toContain("@media (prefers-reduced-motion: reduce)");
 });

 it("lets active buttons theme nested Typography instead of resetting to body text", () => {
  expect(buttonSource).toContain("[&_[data-slot=typography]]:text-inherit");
 });
});
