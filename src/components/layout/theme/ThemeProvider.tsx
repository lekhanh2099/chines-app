"use client";

import {
 createContext,
 useContext,
 useEffect,
 useLayoutEffect,
 useState,
 useSyncExternalStore,
} from "react";

import {
 DEFAULT_THEME_MODE,
 DEFAULT_THEME_PALETTE,
 DEFAULT_UI_STYLE,
 THEME_MODE_STORAGE_KEY,
 THEME_PALETTE_STORAGE_KEY,
 UI_STYLE_STORAGE_KEY,
 ThemeModeSchema,
 ThemePaletteSchema,
 UiStyleSchema,
 type Theme,
 type ThemeMode,
 type ThemePalette,
 type UiStyle,
} from "./theme-contract";

export { ThemeSchema, ThemeModeSchema, ThemePaletteSchema } from "./theme-contract";
export type { Theme, ThemeMode, ThemePalette } from "./theme-contract";

type ThemeContextValue = {
 theme: Theme;
 mode: ThemeMode;
 palette: ThemePalette;
 uiStyle: UiStyle;
 setMode: (mode: ThemeMode) => void;
 setPalette: (palette: ThemePalette) => void;
 setUiStyle: (style: UiStyle) => void;
 toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getInitialMode(): ThemeMode {
 if (typeof window === "undefined") return DEFAULT_THEME_MODE;

 const stored = ThemeModeSchema.safeParse(localStorage.getItem(THEME_MODE_STORAGE_KEY));
 return stored.success ? stored.data : DEFAULT_THEME_MODE;
}

function getInitialPalette(): ThemePalette {
 if (typeof window === "undefined") return DEFAULT_THEME_PALETTE;

 const stored = ThemePaletteSchema.safeParse(localStorage.getItem(THEME_PALETTE_STORAGE_KEY));
 return stored.success ? stored.data : DEFAULT_THEME_PALETTE;
}

function getInitialUiStyle(): UiStyle {
 if (typeof window === "undefined") return DEFAULT_UI_STYLE;

 const stored = UiStyleSchema.safeParse(localStorage.getItem(UI_STYLE_STORAGE_KEY));
 return stored.success ? stored.data : DEFAULT_UI_STYLE;
}

function subscribeSystemTheme(onStoreChange: () => void) {
 if (typeof window === "undefined") return () => undefined;

 const media = window.matchMedia("(prefers-color-scheme: dark)");
 media.addEventListener("change", onStoreChange);
 return () => media.removeEventListener("change", onStoreChange);
}

function getSystemThemeSnapshot(): Theme {
 if (typeof window === "undefined") return "light";
 return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getServerThemeSnapshot() {
 return undefined;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
 const [mode, setMode] = useState<ThemeMode>(getInitialMode);
 const [palette, setPalette] = useState<ThemePalette>(getInitialPalette);
 const [uiStyle, setUiStyle] = useState<UiStyle>(getInitialUiStyle);
 const systemTheme = useSyncExternalStore(
  subscribeSystemTheme,
  getSystemThemeSnapshot,
  getServerThemeSnapshot,
 );
 const isHydrated = systemTheme !== undefined;
 const theme: Theme = mode === ThemeModeSchema.enum.system ? (systemTheme ?? "light") : mode;

 useLayoutEffect(() => {
  if (!isHydrated) return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.setAttribute("data-theme-mode", mode);
  root.setAttribute("data-palette", palette);
  root.classList.toggle("dark", theme === "dark");
  root.setAttribute("data-theme-transitioning", "");
  localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
  localStorage.setItem(THEME_PALETTE_STORAGE_KEY, palette);

  const timer = window.setTimeout(() => {
   root.removeAttribute("data-theme-transitioning");
  }, 180);

  return () => window.clearTimeout(timer);
 }, [isHydrated, mode, palette, theme]);

 useLayoutEffect(() => {
  if (!isHydrated) return;
  document.documentElement.setAttribute("data-ui-style", uiStyle);
  localStorage.setItem(UI_STYLE_STORAGE_KEY, uiStyle);
 }, [isHydrated, uiStyle]);

 useEffect(() => {
  if (!isHydrated) return;

  const color = getComputedStyle(document.documentElement)
   .getPropertyValue("--theme-primary")
   .trim();
  if (!color) return;

  const controller = new AbortController();
  const hideFallbackIcons = () => {
   for (const fallback of document.head.querySelectorAll<HTMLLinkElement>(
    'link[rel~="icon"]:not(#app-theme-favicon)',
   )) {
    fallback.media = "not all";
   }
  };
  const observer = new MutationObserver(hideFallbackIcons);

  void fetch("/favicon.svg", { signal: controller.signal })
   .then((response) => (response.ok ? response.text() : null))
   .then((svg) => {
    if (!svg || controller.signal.aborted) return;

    const current = document.querySelector<HTMLLinkElement>("#app-theme-favicon");
    const icon = current ?? document.createElement("link");
    icon.id = "app-theme-favicon";
    icon.rel = "icon";
    icon.type = "image/svg+xml";
    icon.sizes.value = "any";
    icon.href = `data:image/svg+xml,${encodeURIComponent(svg.replace('fill="#fff"', `fill="${color}"`))}`;
    hideFallbackIcons();
    document.head.append(icon);
    // Next can append fallback icons when streamed metadata arrives.
    observer.observe(document.head, { childList: true });
   })
   .catch(() => {});

  return () => {
   controller.abort();
   observer.disconnect();
  };
 }, [isHydrated, palette, theme]);

 const toggleTheme = () => {
  setMode(theme === "light" ? ThemeModeSchema.enum.dark : ThemeModeSchema.enum.light);
 };

 return (
  <ThemeContext
   value={{
    theme: isHydrated ? theme : "light",
    mode: isHydrated ? mode : DEFAULT_THEME_MODE,
    palette: isHydrated ? palette : DEFAULT_THEME_PALETTE,
    uiStyle: isHydrated ? uiStyle : DEFAULT_UI_STYLE,
    setMode,
    setPalette,
    setUiStyle,
    toggleTheme,
   }}
  >
   {children}
  </ThemeContext>
 );
}

export function useTheme() {
 const context = useContext(ThemeContext);
 if (!context) throw new Error("useTheme must be used within ThemeProvider");
 return context;
}
