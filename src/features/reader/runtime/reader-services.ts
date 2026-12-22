import { z } from "zod";
import type { ReactNode } from "react";
import type { ReaderDocumentResource } from "@/features/reading/model/reading-document.schemas";
import type { ReaderSegment, ReaderSection } from "../model/reader-document.types";
import type {
 ContextualPronunciationAnalysis,
 ContextualPronunciationGlyph,
 ContextualReadingUnit,
} from "@/lib/pronunciation/contextual-pronunciation";
import type { ReaderSpeechService } from "./reader-speech";
import type { ReaderSelection } from "./reader-selection";

const readerAnnotationSchema = z.strictObject({
 id: z.string().min(1),
 segmentId: z.string().min(1),
 text: z.string().min(1),
 noteText: z.string(),
 start: z.number().int().nonnegative(),
 end: z.number().int().positive(),
 color: z.enum(["yellow", "green", "blue", "pink"]).optional(),
});
export type ReaderAnnotation = z.output<typeof readerAnnotationSchema>;
export type ReaderServices = {
 compactContent?: boolean;
 vocabulary?: Readonly<ReaderDocumentResource["vocabulary"]>;
 toolbar?: {
  stickyOffset?: "none" | "page" | "tabs";
  actions?: ReactNode;
  leadingActions?: ReactNode;
  hideAdvancedTools?: boolean;
  hideContentDisplay?: boolean;
  hidePinyinToggle?: boolean;
  hideTranslationToggle?: boolean;
  /** Hides previous / segment counter / next / restart (the surface offers its own navigation). */
  hideSegmentNavigation?: boolean;
  /** Hides the entire reader toolbar when the surface already provides its own audio player. */
  hideToolbar?: boolean;
 };
 renderReader?: (input: { content: ReactNode; toolbar: ReactNode }) => ReactNode;
 placeToolbarInLayout?: boolean;
 renderTools?: (input: { content: ReactNode }) => ReactNode;
 renderHanzi?: (input: { segment: ReaderSegment; content: ReactNode }) => ReactNode;
 renderSegment?: (input: { segment: ReaderSegment; content: ReactNode }) => ReactNode;
 renderSection?: (input: { section: ReaderSection; content: ReactNode }) => ReactNode;
 speech?: ReaderSpeechService;
 /** Reader section IDs that have real audio recordings and must not trigger TTS playback. */
 speechDisabledSectionIds?: ReadonlySet<string>;
 lookup?: (selection: ReaderSelection) => void;
 annotations?: {
  items: readonly ReaderAnnotation[];
  onOpen: (annotation: ReaderAnnotation, rect: DOMRect) => void;
  onSelection: (selection: ReaderSelection) => void;
 };
 pronunciationReview?: {
  analyses: Pick<ReadonlyMap<string, ContextualPronunciationAnalysis>, "get">;
  readingUnitsBySegmentId: Pick<ReadonlyMap<string, readonly ContextualReadingUnit[]>, "get">;
  /** Pinyin for segments that carry none of their own. */
  pinyinBySegmentId?: Pick<ReadonlyMap<string, string>, "get">;
  onInspect: (target: {
   segmentId: string;
   analysis: ContextualPronunciationAnalysis;
   glyph: ContextualPronunciationGlyph;
   rect: DOMRect;
  }) => void;
 };
};
