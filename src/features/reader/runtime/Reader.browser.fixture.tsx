import { NextIntlClientProvider } from "next-intl";
import { StrictMode, memo, useLayoutEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";

import { loadAppMessages } from "@/i18n/messages";
import type { AppLocale } from "@/i18n/config";
import {
 analyzeContextualPronunciation,
 getContextualReadingUnits,
} from "@/lib/pronunciation/contextual-pronunciation";
import { Typography } from "@/components/ui/display/typography";
import { ContextualHanzi } from "@/features/hanzihome/components/reading/ContextualReaderText";
import { scrollAppContentToElement } from "@/components/layout/scroll/app-scroll";
import "@/app/globals.css";
import { Reader } from "../components/Reader";
import { cookReaderData } from "../model/cook-reader-data";
import type { ReaderDataInput } from "../model/reader.schemas";
import { ReaderProvider } from "./ReaderProvider";
import {
 useReaderCommands,
 useReaderPlaybackProgress,
 useReaderRegistry,
 useReaderSegment,
 useReaderSegmentPosition,
 useReaderStore,
 useReaderSelector,
} from "./reader-context";
import type { ReaderCommands } from "./reader-playback";
import type { ReaderSpeechService } from "./reader-speech";
import type { ReaderServices } from "./reader-services";
import type { ReaderStore } from "./reader-store";
import { installPinyinSelection, isPinyinSelectionActive } from "./pinyin-selection";
import { captureReaderSelection } from "./reader-selection";

export function useLessonAnnotationContext() {
 return null;
}

export function useOptionalMandarinTtsControls() {
 return undefined;
}

function IntegratedWorkspace({ children }: { children: ReactNode }) {
 const activeId = useReaderSelector((state) => state.navigation.activeSegmentId);
 return <div data-workspace-active={activeId}>{children}</div>;
}

function createHarness() {
 const container = document.createElement("div");
 container.className = "h-screen overflow-y-auto";
 container.dataset.appScrollViewport = "true";
 document.body.append(container);
 const root = createRoot(container);
 const captured: { store?: ReaderStore; commands?: ReaderCommands } = {};
 const counts = new Map<string, number>();
 const pending: {
  input: Parameters<ReaderSpeechService["speak"]>[0];
  resolve: (result: Awaited<ReturnType<ReaderSpeechService["speak"]>>) => void;
 }[] = [];
 const stops = { first: 0, second: 0 };
 const lookups: string[] = [];
 const annotationActions: string[] = [];
 const reviews: string[] = [];
 const vocabularySpeech: string[] = [];
 const speech: ReaderSpeechService = {
  speak: (input) => new Promise((resolve) => pending.push({ input, resolve })),
  stop: () => {
   stops.first += 1;
  },
 };
 const replacement: ReaderSpeechService = {
  speak: (input) => new Promise((resolve) => pending.push({ input, resolve })),
  stop: () => {
   stops.second += 1;
  },
 };
 const Probe = memo(function Probe({ id }: { id: string }) {
  const segment = useReaderSegment(id);
  const active = useReaderSegmentPosition(id) !== "";
  const progress = useReaderPlaybackProgress(id);
  const registry = useReaderRegistry();
  const store = useReaderStore();
  const commands = useReaderCommands();
  useLayoutEffect(() => {
   captured.store = store;
   captured.commands = commands;
  }, [store, commands]);
  counts.set(id, (counts.get(id) ?? 0) + 1);
  return (
   <div
    ref={(element) => registry.set(id, element)}
    data-probe={id}
    data-active={active}
    data-progress={progress}
   >
    <Typography>{segment?.zh}</Typography>
   </div>
  );
 });
 const data = [
  { id: "a", zh: "你好。" },
  { id: "b", zh: "中国。" },
  { id: "c", zh: "再见。" },
 ];
 let content = cookReaderData(data);
 const renderRuntime = (replaceSpeech = false) => {
  root.render(
   <StrictMode>
    <ReaderProvider content={content} services={{ speech: replaceSpeech ? replacement : speech }}>
     {content.segmentIds.map((id) => (
      <Probe key={id} id={id} />
     ))}
    </ReaderProvider>
   </StrictMode>,
  );
 };
 return {
  mount: renderRuntime,
  async vocabulary() {
   const messages = await loadAppMessages("vi");
   root.render(
    <NextIntlClientProvider locale="vi" messages={messages}>
     <div lang="zh-CN" className="p-8 font-hanzi text-2xl" data-vocabulary-preview>
      <ContextualHanzi
       text="传统"
       pinyin="chuántǒng"
       onSpeak={() => {
        vocabularySpeech.push("传统");
        container.dataset.vocabularyPlayback = String(vocabularySpeech.length);
       }}
      />
     </div>
    </NextIntlClientProvider>,
   );
  },
  useViewport() {
   container.className = "";
   delete container.dataset.appScrollViewport;
  },
  scrollWithDefaultOptions(id: string) {
   const target = container.querySelector<HTMLElement>(`[data-reader-segment="${id}"]`);
   scrollAppContentToElement(target, { behavior: "instant", block: "center" });
  },
  async pair() {
   const messages = await loadAppMessages("vi");
   root.render(
    <NextIntlClientProvider locale="vi" messages={messages}>
     <Reader
      data={[
       { id: "same", zh: "你好。", pinyin: "nǐ hǎo" },
       { id: "next", zh: "第一篇。" },
      ]}
      services={{ speech }}
     />
     <Reader
      data={[
       { id: "same", zh: "再见。", pinyin: "zài jiàn" },
       { id: "next", zh: "第二篇。" },
      ]}
      services={{ speech }}
     />
    </NextIntlClientProvider>,
   );
  },
  async facade(
   input: ReaderDataInput,
   withSpeech = false,
   locale: AppLocale = "vi",
   withAnnotations = false,
   vocabulary?: ReaderServices["vocabulary"],
  ) {
   const messages = await loadAppMessages(locale);
   const sourceAnalysis = analyzeContextualPronunciation({
    text: "你好。",
    sourcePinyin: "nǐ hǎo",
   });
   root.render(
    <StrictMode>
     <NextIntlClientProvider locale={locale} messages={messages}>
      <Reader
       data={input}
       services={{
        vocabulary,
        renderReader: ({ content }) => <IntegratedWorkspace>{content}</IntegratedWorkspace>,
        renderSection: ({ section, content }) => (
         <div data-edit-section={section.id}>{content}</div>
        ),
        renderSegment: ({ segment, content }) => (
         <div data-edit-segment={segment.id}>{content}</div>
        ),
        speech: withSpeech ? speech : undefined,
        lookup: (selection) => lookups.push(selection.text),
        annotations: withAnnotations
         ? {
            items: [
             {
              id: "annotation",
              segmentId: "source",
              text: "你",
              noteText: "Ghi chú dòng 1\nGhi chú dòng 2",
              start: 0,
              end: 1,
             },
             {
              id: "highlight",
              segmentId: "source",
              text: "。",
              noteText: " ",
              start: 2,
              end: 3,
             },
            ],
            onOpen: (annotation) => annotationActions.push(annotation.id),
            onSelection: (selection) => annotationActions.push(selection.text),
           }
         : undefined,
        pronunciationReview: withAnnotations
         ? {
            analyses: new Map([["source", sourceAnalysis]]),
            readingUnitsBySegmentId: new Map([
             ["source", getContextualReadingUnits(sourceAnalysis)],
            ]),
            onInspect: (target) => reviews.push(target.glyph.text),
           }
         : undefined,
       }}
      />
     </NextIntlClientProvider>
    </StrictMode>,
   );
  },
  async grouped(withSpeech = false, withReadingUnits = true) {
   const messages = await loadAppMessages("vi");
   const analysis = analyzeContextualPronunciation({ text: "他不太伤心。" });
   root.render(
    <StrictMode>
     <NextIntlClientProvider locale="vi" messages={messages}>
      <Reader
       data={[{ id: "grouped", zh: "他不太伤心。", vi: "Anh ấy không quá buồn." }]}
       services={{
        speech: withSpeech ? speech : undefined,
        vocabulary: [{ id: "sad", word: "伤心", pinyin: "shāngxīn", meaning: "buồn lòng" }],
        lookup: (selection) => lookups.push(selection.text),
        pronunciationReview: {
         analyses: new Map([["grouped", analysis]]),
         readingUnitsBySegmentId: withReadingUnits
          ? new Map([["grouped", getContextualReadingUnits(analysis)]])
          : new Map(),
         onInspect: (target) => reviews.push(target.glyph.text),
        },
       }}
      />
     </NextIntlClientProvider>
    </StrictMode>,
   );
  },
  select: (id: string) => captured.commands?.selectSegment(id),
  play: () => captured.commands?.playCurrent(),
  progress: (index: number, progress: number) => pending[index]?.input.onProgress?.({ progress }),
  finish: (index: number) => pending[index]?.resolve({ completed: true, cancelled: false }),
  replaceContent: (input: ReaderDataInput) => {
   content = cookReaderData(input);
   renderRuntime();
  },
  snapshot: () => ({
   state: captured.store?.state,
   counts: Object.fromEntries(counts),
   pending: pending.length,
   stops: { ...stops },
   lookups: [...lookups],
   annotationActions: [...annotationActions],
   reviews: [...reviews],
   vocabularySpeech: [...vocabularySpeech],
   inputs: pending.map((request) => ({
    segmentId: request.input.segmentId,
    text: request.input.text,
    startOffset: request.input.startOffset,
   })),
  }),
  rubySelection() {
   const wrapper = document.createElement("div");
   wrapper.innerHTML =
    "<span data-reader-source><ruby>你<rp>(</rp><rt>nǐ</rt><rp>)</rp></ruby><span data-reader-pinyin>hǎo</span>好</span>";
   const source = wrapper.firstChild;
   if (!source) throw new Error("Missing selection fixture");
   document.body.append(wrapper);
   const range = document.createRange();
   range.selectNodeContents(source);
   const selection = window.getSelection();
   selection?.removeAllRanges();
   selection?.addRange(range);
   const result = captureReaderSelection(wrapper, { id: "ruby", kind: "sentence", zh: "你好" });
   selection?.removeAllRanges();
   wrapper.remove();
   return result ? { text: result.text, start: result.start, end: result.end } : null;
  },
  pinyinSelection() {
   const wrapper = document.createElement("div");
   wrapper.innerHTML =
    '<span data-reader-source><ruby><span class="select-text">你</span><rt data-pinyin-selectable><span>nǐ</span></rt></ruby><ruby><span class="select-text">好</span><rt data-pinyin-selectable><span>hǎo</span></rt></ruby></span>';
   document.body.append(wrapper);
   const uninstall = installPinyinSelection();
   const [first, second] = wrapper.querySelectorAll("rt");
   if (!first || !second) throw new Error("Missing Pinyin selection fixture");
   first.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
   const range = document.createRange();
   range.setStart(first, 0);
   range.setEnd(second, second.childNodes.length);
   const selection = window.getSelection();
   selection?.removeAllRanges();
   selection?.addRange(range);
   const clipboardData = new DataTransfer();
   document.dispatchEvent(new ClipboardEvent("copy", { bubbles: true, clipboardData }));
   const captured = captureReaderSelection(wrapper, { id: "ruby", kind: "sentence", zh: "你好" });
   const hanzi = wrapper.querySelector(".select-text");
   const pinyin = first.querySelector("span");
   const baseSelectable = hanzi ? getComputedStyle(hanzi).userSelect : "";
   const pinyinSelectable = pinyin ? getComputedStyle(pinyin).userSelect : "";
   document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
   const result = {
    copied: clipboardData.getData("text/plain"),
    capturedHanzi: captured?.text ?? null,
    baseSelectable,
    pinyinSelectable,
    activeAfterPressElsewhere: isPinyinSelectionActive(),
   };
   selection?.removeAllRanges();
   uninstall();
   wrapper.remove();
   return result;
  },
  unmount: () => root.unmount(),
 };
}

export type ReaderBrowserHarness = ReturnType<typeof createHarness>;
declare global {
 interface Window {
  readerHarness: ReaderBrowserHarness;
 }
}
window.readerHarness = createHarness();
