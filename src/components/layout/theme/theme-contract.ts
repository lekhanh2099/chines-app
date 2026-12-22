import { z } from "zod";

export const ThemeSchema = z.enum(["light", "dark"]);
export type Theme = z.infer<typeof ThemeSchema>;

export const ThemeModeSchema = z.enum(["system", "light", "dark"]);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;
export const THEME_MODE_STORAGE_KEY = "chines-app-theme";
export const DEFAULT_THEME_MODE: ThemeMode = ThemeModeSchema.enum.system;

export const ThemePaletteSchema = z.enum([
 "editorial",
 "jade",
 "warm",
 "plum",
 "mono",
 "tea",
 "lagoon",
]);
export type ThemePalette = z.infer<typeof ThemePaletteSchema>;
export const THEME_PALETTE_STORAGE_KEY = "chines-app-theme-palette";
export const DEFAULT_THEME_PALETTE: ThemePalette = ThemePaletteSchema.enum.editorial;

export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var modes=${JSON.stringify(ThemeModeSchema.options)};var palettes=${JSON.stringify(ThemePaletteSchema.options)};var mode=localStorage.getItem(${JSON.stringify(THEME_MODE_STORAGE_KEY)});var palette=localStorage.getItem(${JSON.stringify(THEME_PALETTE_STORAGE_KEY)});if(!modes.includes(mode))mode=${JSON.stringify(DEFAULT_THEME_MODE)};if(!palettes.includes(palette))palette=${JSON.stringify(DEFAULT_THEME_PALETTE)};var theme=mode==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):mode;var root=document.documentElement;root.setAttribute("data-theme",theme);root.setAttribute("data-theme-mode",mode);root.setAttribute("data-palette",palette);root.classList.toggle("dark",theme==="dark")}catch{}})()`;
