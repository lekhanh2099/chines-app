# Theme and color contract

`chines-app` implements Hanzi Studio's **Editorial Study Workspace** visual system while
preserving the local shadcn primitive boundary and existing persisted theme keys.

Source visual reference for this consolidation:

```text
lekhanh2099/hanzi-studio
commit 0568e6cd15d868ac968dfe03533d99429a4e9fcf
src/styles/theme.css
docs/STYLE_GUIDE.md
docs/engineering/UI_SYSTEM.md
.agents/skills/hanzi-frontend-quality/SKILL.md
```

Local runtime ownership remains authoritative:

```text
ThemeProvider                  -> mode/palette/UI style persistence + root attributes
src/app/globals.css            -> canonical light/dark foundations + shadcn aliases
src/app/theme-palettes.css     -> palette overrides
src/app/surface-system.css     -> surface-role aliases and transitions
src/components/ui/**           -> visual primitive anatomy
```

## 1. Product visual hierarchy

Hanzi and the current learning unit dominate. Immediate study actions come second.
Pinyin, Vietnamese meaning, metadata, source and settings are supporting layers.

Light mode uses a pale cool canvas and near-paper work surface; dark mode uses
deep navy layers. Establish hierarchy with borders, spacing and typography
without surrounding every group with another hairline border.

The app is a reading/practice workspace, not an analytics dashboard. Prefer authored
document composition, whitespace and a small number of meaningful surfaces over grids
of equal-weight cards, KPI tiles, decorative hero panels or nested card stacks.

Primary indigo is for the current primary action, active location, selection and
playback progress. Accent teal supports audio and secondary learning state. It is not a
second brand fill for large surfaces.

## 2. Canonical surface roles

```text
canvas          -> --theme-background
work/document   -> --theme-surface / --theme-reading-canvas
grouped support -> --theme-surface-muted
overlay         -> --theme-surface-raised
hover           -> --theme-surface-hover
selected        -> --theme-primary-soft + --theme-primary emphasis
```

Existing aliases (`bg-card`, `bg-subtle`, `surface-base`, etc.) resolve to these roles.
Feature code never invents another palette or card recipe.

## 3. Color syntax

Authoritative theme colors use numeric `oklch()` channels and decimal alpha only.

Forbidden in `globals.css` theme foundations, `theme-palettes.css` and
`surface-system.css`:

- HSL/HSLA percentage channels;
- `color-mix(... N%, ...)` recipes;
- raw RGB/hex theme definitions;
- decorative gradients.

This keeps the palette explicit and auditable. Tool-owned content colors such as a PDF
annotation pen or rich-text authored color are data, not app-theme tokens, and stay
inside their dedicated tool owner.

## 4. Palette compatibility

Persisted palette keys remain:

```text
editorial | jade | warm | plum | mono | tea | lagoon
```

`editorial`, `jade`, `plum` and `mono` use the Hanzi Studio palette directly. The stored
key `warm` renders the Hanzi Studio sepia palette without breaking existing localStorage.
`tea` remains as a backwards-compatible extra palette but follows the same Editorial
Study Workspace hierarchy.

Every palette defines light and dark states. Palette changes may alter the canonical
source theme roles, but semantic warning/success/danger meaning must remain legible and
interaction state may not depend on color alone.

Light/dark mode owns neutral card/popover/input/elevated foundations, generic
control/shell surfaces, borders and base text. The accent palette owns restrained
outer-canvas tint, perceptible low-chroma base-surface tint, primary/accent,
focus rings, selected/active navigation and brand-oriented chart emphasis.
Semantic success/warning/danger/info/purple meanings remain palette-independent.

Application surfaces use the `surface-system.css` ladder: canvas, subtle, base,
raised, plus hover/selected. `surface-base` stays visibly related to the canvas
but lighter/calmer so Card/Header/Sidebar do not become unrelated white islands.
Hover and selected backgrounds derive from low-chroma `--accent`, not
high-chroma `--primary`; primary owns selected text/icons/borders, focus and
primary actions. Palettes must not redefine raw `--card`, Popover/Dialog/input,
border/text foundations or semantic status colors, and must preserve readable
contrast in both light and dark definitions.

Active text and icons use palette emphasis. Typography nested in an active
Button/Menu item inherits the primitive's active color rather than resetting
to normal body text. Add palettes through `ThemePaletteSchema`, the
`Settings.appearance.palettes` messages and `theme-palettes.css`, preserving
the existing theme owner rather than adding a feature store or palette class
system.

## 5. Geometry and motion

```text
control radius -> 0.625rem
panel/card     -> 0.875rem
dialog         -> 1rem
touch target   -> 2.75rem minimum
```

Borders establish normal hierarchy. Shadows are restrained and reserved for focus or
elevated/transient surfaces. Feature hover styles never translate or scale the hit
target under the pointer. Theme transition is short and limited to major structural
surfaces; reduced motion disables it.

## 6. Typography and learning content

Font sizes use semantic Tailwind/rem values, never pixel declarations. Chinese learner
content uses the feature-owned Hanzi/Pinyin/translation typography contracts. Reading
support text never competes with canonical Hanzi.

Do not use `w-fit`, `h-fit`, `fit-content`, `min-content` or `max-content` as layout
repairs. Use wrapping, `min-w-0`, parent alignment, inline layout where intrinsically
semantic, and bounded grid/flex composition.

## 7. Settings and verification

Appearance settings expose system/light/dark plus every persisted palette. Theme work is
not complete from source inspection alone. Render Settings and a content-heavy learning
surface in light and dark, switch every palette, and verify mobile, iPad portrait and
desktop when the environment supports browser rendering.

`npm run ui:check` enforces the machine-detectable subset. `npm run check` remains the
complete repository gate.

## 8. Tactile shell and elevation

Tactile is the only UI style; there is no style switch or style attribute. A
`chines-app-ui-style` value left in a browser by the retired Classic style is ignored.
The mode and palette preferences keep their own keys.

The app uses a low-chroma outer shell canvas, a high-contrast inverse rail and
lightly raised interactive surfaces. Shell, pill, dock, card, and inset shadows are
registered as semantic tokens. The base light and dark blocks in `globals.css` own
the matte surfaces shared by the palettes; only Mono overrides them. Mono
Light pairs a silver shell with a neutral charcoal dock. Each other palette
keeps its accent identity with a restrained shell tint.

Check Hanzi and Pinyin contrast against the actual reading surface in all seven
palettes. Inspect the app on desktop, ultrawide, portrait tablet
and mobile. Verify that sidebar collapse transitions smoothly and switches
widths immediately with reduced motion.
