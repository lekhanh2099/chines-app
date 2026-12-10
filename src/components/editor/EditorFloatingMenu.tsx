"use client";

import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

import {
 BasePopover as Popover,
 BasePopoverPositioner,
 BasePopoverPopup,
} from "@/components/ui/overlays/base-popover";
import { useDebounce } from "@/hooks/useDebounce";
import { FloatingMenuFormatToolbar } from "./floating-menu/FloatingMenuFormatToolbar";
import {
 FloatingMenuInlineNotePanel,
 FloatingMenuLinkSearchPanel,
} from "./floating-menu/FloatingMenuPanels";
import { preserveEditorSelection } from "./floating-menu/preserve-editor-selection";
import { useFloatingMenuEditorCommands } from "./floating-menu/useFloatingMenuEditorCommands";
import { useFloatingMenuFormatting } from "./floating-menu/useFloatingMenuFormatting";
import { useFloatingMenuPanels } from "./floating-menu/useFloatingMenuPanels";
import { useFloatingMenuSelection } from "./floating-menu/useFloatingMenuSelection";

const DEBOUNCE_DELAY = 500;

export default function EditorFloatingMenu() {
 const [editor] = useLexicalComposerContext();
 const panels = useFloatingMenuPanels(editor);
 const { linkSearch, inlineNote, resetPanels, closePanels, openLinkSearch } = panels;
 const formatting = useFloatingMenuFormatting(editor);
 const { setIsPinyinActive, syncFormatsFromSelection } = formatting;
 const {
  draftSelection,
  hasAnchor,
  isViewportHidden,
  setIsViewportHidden,
  getAnchor,
  updateSelectionState,
 } = useFloatingMenuSelection({
  editor,
  showLinkSearch: linkSearch.isOpen,
  showInlineNote: inlineNote.isOpen,
  resetPanels,
  setIsPinyinActive,
  syncFormatsFromSelection,
 });

 const debouncedSelection = useDebounce(draftSelection, DEBOUNCE_DELAY);
 const selectedText = debouncedSelection.text;
 const contextSentence = debouncedSelection.contextSentence;

 useFloatingMenuEditorCommands(editor, updateSelectionState, openLinkSearch);

 const finalPopupOpen =
  hasAnchor &&
  !isViewportHidden &&
  Boolean(selectedText) &&
  draftSelection.text === selectedText &&
  draftSelection.contextSentence === contextSentence;

 useEffect(() => {
  if (!finalPopupOpen) return;
  const hide = () => setIsViewportHidden(true);
  window.addEventListener("resize", hide);
  return () => window.removeEventListener("resize", hide);
 }, [finalPopupOpen, setIsViewportHidden]);

 if (typeof window === "undefined" || !finalPopupOpen) return null;

 return (
  <Popover.Root
   open={finalPopupOpen}
   onOpenChange={(open) => {
    if (!open) {
     setIsViewportHidden(true);
     closePanels();
    }
   }}
   modal={false}
  >
   <Popover.Portal>
    <BasePopoverPositioner
     anchor={getAnchor}
     side="top"
     align="center"
     sideOffset={12}
     collisionPadding={12}
     positionMethod="fixed"
    >
     <BasePopoverPopup
      variant="default"
      initialFocus={false}
      finalFocus={false}
      onMouseDown={preserveEditorSelection}
     >
      <div className="grid gap-1.5 p-2">
       <FloatingMenuFormatToolbar
        editor={editor}
        showPanelToggles
        pinyinSourceText={draftSelection.text || selectedText}
        formatting={formatting}
        linkSearch={linkSearch}
        inlineNote={inlineNote}
       />

       {linkSearch.isOpen ? <FloatingMenuLinkSearchPanel linkSearch={linkSearch} /> : null}

       {inlineNote.isOpen ? <FloatingMenuInlineNotePanel inlineNote={inlineNote} /> : null}
      </div>
     </BasePopoverPopup>
    </BasePopoverPositioner>
   </Popover.Portal>
  </Popover.Root>
 );
}
