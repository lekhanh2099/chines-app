import { describe, expect, it } from "vitest";

import { inspectUiSource } from "./check-ui-standards.mjs";

function inspect(source) {
 return inspectUiSource({ file: "src/features/example/Example.tsx", source });
}

describe("UI standards guard", () => {
 it("rejects direct primitive-library imports outside the UI boundary", () => {
  expect(inspect('import { Dialog } from "@base-ui/react/dialog";')).toEqual([
   expect.stringContaining("directPrimitiveImport"),
  ]);
 });

 it("rejects raw application controls and typography", () => {
  const failures = inspect(
   "export function Example() { return <><button>Save</button><p>Body</p></>; }",
  );

  expect(failures).toEqual([
   expect.stringContaining("rawInteractiveControl"),
   expect.stringContaining("rawApplicationTypography"),
  ]);
 });

 it("requires the canonical Tabs contract in migrated learning workspaces", () => {
  expect(
   inspectUiSource({
    file: "src/features/hanzihome/reader/ReaderWorkspace.tsx",
    source:
     'export function ReaderWorkspace() { return <div role="tablist"><button role="tab">Reader</button></div>; }',
   }),
  ).toEqual([
   expect.stringContaining("manualTabSemantics"),
   expect.stringContaining("manualTabSemantics"),
   expect.stringContaining("rawInteractiveControl"),
  ]);
 });

 it("rejects manual tab semantics outside migrated workspace folders", () => {
  expect(
   inspectUiSource({
    file: "src/features/hanzihome/html-artifacts/Example.tsx",
    source:
     'export function Example() { return <div role="tablist"><Button role="tab">File</Button></div>; }',
   }),
  ).toEqual([
   expect.stringContaining("manualTabSemantics"),
   expect.stringContaining("manualTabSemantics"),
  ]);
 });

 it("rejects nested app main landmarks beneath AppScrollViewport", () => {
  expect(
   inspectUiSource({
    file: "src/app/(app)/reader/page.tsx",
    source: "export function Page() { return <main />; }",
   }),
  ).toEqual([expect.stringContaining("nestedAppMain")]);
 });

 it("allows parent-owned layout classes on canonical primitives", () => {
  expect(
   inspect(
    'export function Example() { return <><Button className="w-full md:hidden" /><Card className="grid gap-3" /><ActionCard className="w-full" /><Chip className="shrink-0" /><SelectTrigger className="w-full" /><DialogContent className="max-w-2xl" /></>; }',
   ),
  ).toEqual([]);
 });

 it("rejects primitive-owned visual classes and arbitrary feature z-index", () => {
  const failures = inspect(
   'export function Example() { return <><Button className="bg-primary px-4" /><Card className="rounded-xl border bg-bg-card p-4" /><ActionCard className="hover:bg-bg-elevated" /><Badge className="text-xs" /><Chip className="rounded-full px-3" /><DialogContent className="rounded-xl p-8" /><DropdownMenuContent className="shadow-theme-sm" /><BasePopoverPopup className="bg-bg-card" /><div className="z-[99]" /></>; }',
  );

  expect(failures).toEqual([
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("featureOwnedZIndex"),
  ]);
 });

 it("rejects namespace component visual bypasses", () => {
  expect(
   inspect(
    'export function Example() { return <><Popover.Trigger className="rounded-xl bg-bg-card px-3" /><Popover.Popup className="border bg-bg-elevated p-2" /></>; }',
   ),
  ).toEqual([
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("primitiveClassName"),
  ]);
 });

 it("rejects descendant styling that reaches into canonical component anatomy", () => {
  const failures = inspect(
   'export function Example() { return <PageHeader className="[&_h1]:text-2xl [&_p]:leading-5" />; }',
  );

  expect(failures).toEqual([
   expect.stringContaining("primitiveClassName"),
   expect.stringContaining("componentAnatomyOverride"),
  ]);
 });

 it("rejects select trigger visual repair at feature call sites", () => {
  expect(
   inspect(
    'export function Example() { return <SelectTrigger className="h-10 rounded-lg bg-bg-card px-3 text-sm shadow-none" />; }',
   ),
  ).toEqual([expect.stringContaining("primitiveClassName")]);
 });

 it("rejects fixed margin and space-between utilities in component composition", () => {
  const failures = inspect(
   'export function Example() { return <><div className="mt-4" /><div className="sm:mb-3" /><div className="space-y-2" /></>; }',
  );

  expect(failures).toEqual([
   expect.stringContaining("fixedMarginSpacing"),
   expect.stringContaining("fixedMarginSpacing"),
   expect.stringContaining("spaceBetweenSpacing"),
  ]);
 });

 it("allows auto margins only as alignment mechanics", () => {
  expect(
   inspect(
    'export function Example() { return <><div className="mx-auto" /><div className="ml-auto" /><div className="mr-auto" /></>; }',
   ),
  ).toEqual([]);
 });

 it("allows horizontal margin only for genuine inline text separation", () => {
  expect(
   inspect(
    'export function Example() { return <span className="inline-flex mx-1 rounded-lg">token</span>; }',
   ),
  ).toEqual([]);

  expect(inspect('export function Example() { return <div className="mx-1" />; }')).toEqual([
   expect.stringContaining("fixedMarginSpacing"),
  ]);
 });

 it("rejects feature-owned rings, thick borders, arbitrary radii and oversized radii", () => {
  const failures = inspect(
   'export function Example() { return <><div className="ring-2 ring-primary/20" /><div className="border-l-2" /><div className="rounded-[13px]" /><div className="rounded-2xl" /></>; }',
  );

  expect(failures).toEqual([
   expect.stringContaining("featureOwnedRing"),
   expect.stringContaining("featureThickBorder"),
   expect.stringContaining("featureArbitraryRadius"),
   expect.stringContaining("featureLargeRadius"),
  ]);
 });

 it("allows stable feature surfaces within the shared radius scale", () => {
  expect(
   inspect(
    'export function Example() { return <div className="rounded-xl border border-border-default bg-bg-card" />; }',
   ),
  ).toEqual([]);
 });

 it("rejects max-width on the direct fluid PageContainer root", () => {
  expect(
   inspect(
    'export function Example() { return <PageContainer><div className="grid w-full max-w-7xl"><div className="max-w-prose" /></div></PageContainer>; }',
   ),
  ).toEqual([expect.stringContaining("pageRootMaxWidth")]);
 });

 it("allows readable measures inside a fluid PageContainer root", () => {
  expect(
   inspect(
    'export function Example() { return <PageContainer><div className="grid w-full"><div className="max-w-prose" /></div></PageContainer>; }',
   ),
  ).toEqual([]);
 });

 it("does not police ordinary styled structural text containers", () => {
  expect(
   inspect(
    'export function Example({ label }) { return <><div className="font-bold text-text-primary">Heading</div><div className="text-sm">{label}</div></>; }',
   ),
  ).toEqual([]);
 });

 it("ignores test markup so component mocks can use native controls", () => {
  expect(
   inspectUiSource({
    file: "src/features/example/Example.test.tsx",
    source: "export function Mock() { return <button>Mock action</button>; }",
   }),
  ).toEqual([]);
 });

 it("allows layout divs that only compose typed text", () => {
  expect(
   inspect(
    'export function Example() { return <div className="grid gap-2"><Typography weight="bold">Heading</Typography></div>; }',
   ),
  ).toEqual([]);
 });

 it("rejects arbitrary color and gradient utility recipes outside the UI boundary", () => {
  const failures = inspect(
   'export function Example() { return <div className="bg-[#20233a] text-[rgb(255,255,255)] bg-[linear-gradient(120deg,#fff,#000)]" />; }',
  );

  expect(failures).toEqual([expect.stringContaining("featureVisualEscapeHatch")]);
 });

 it("rejects legacy glass, blur, hero, and elevated-surface escape hatches outside the UI boundary", () => {
  const failures = inspect(
   'export function Example() { return <div className="app-glass-surface app-gradient-hero backdrop-blur-sm shadow-theme-lg" />; }',
  );

  expect(failures).toEqual([expect.stringContaining("featureSurfaceEscapeHatch")]);
 });

 it("allows semantic surface tokens outside the UI boundary on non-primitive layout", () => {
  expect(
   inspect(
    'export function Example() { return <div className="bg-bg-card text-text-primary shadow-theme-sm" />; }',
   ),
  ).toEqual([]);
 });

 it("allows primitive implementation details inside the UI owner boundary", () => {
  expect(
   inspectUiSource({
    file: "src/components/ui/actions/button.tsx",
    source: 'export function Button() { return <button className="bg-primary px-4" />; }',
    isUiOwner: true,
   }),
  ).toEqual([]);
 });

 it("still rejects fixed margin inside UI owners so spacing stays parent-driven", () => {
  expect(
   inspectUiSource({
    file: "src/components/ui/example.tsx",
    source: 'export function Example() { return <div className="mt-2" />; }',
    isUiOwner: true,
   }),
  ).toEqual([expect.stringContaining("fixedMarginSpacing")]);
 });

 it("allows overlay elevation inside the UI primitive boundary", () => {
  expect(
   inspectUiSource({
    file: "src/components/ui/overlays/dialog.tsx",
    source: 'export function Dialog() { return <div className="shadow-theme-lg" />; }',
    isUiOwner: true,
   }),
  ).toEqual([]);
 });

 it("rejects styling by content in every class string, also inside UI owners", () => {
  // "x" is no utility: Tailwind reads this file too and would compile a real class.
  const inspectClasses = (classes) =>
   inspectUiSource({
    file: "src/components/ui/example.tsx",
    source: `const sizes = { small: ${classes} };`,
    isUiOwner: true,
   });

  for (const classes of [
   '"has-checked:x"',
   '"flex has-[>svg]:x"',
   '"dark:has-data-checked:x"',
   '"group-has-disabled/field:x"',
   '"[&:has(svg)]:x"',
   "`${base} has-checked:x`",
  ]) {
   expect(inspectClasses(classes), classes).toEqual([expect.stringContaining("hasSelector")]);
  }

  expect(inspectClasses('"data-has-image:x aria-haspopup:x"')).toEqual([]);
 });

 it("rejects custom skeleton components and pulse-box loading containers outside UI owners", () => {
  const failures = inspect(
   'export function LessonSkeleton() { return <div className="grid animate-pulse gap-2" />; }',
  );

  expect(failures).toEqual([
   expect.stringContaining("skeletonComponentProhibited"),
   expect.stringContaining("skeletonPulseProhibited"),
  ]);
 });

 it("allows live recording pulse dots and pulsing status icons", () => {
  expect(
   inspect(
    'export function Recorder() { return <><Mic className="animate-pulse text-danger" /><span className="size-2 animate-pulse rounded-full bg-danger" /></>; }',
   ),
  ).toEqual([]);
 });
});
