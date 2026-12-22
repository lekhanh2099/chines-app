"use client";

import { useDeferredValue, useMemo, useState, useSyncExternalStore } from "react";
import { Filter, LayoutGrid, Library, List, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

import {
 SidePanel,
 SidePanelSheet,
 SidePanelTrigger,
} from "@/components/layout/workspace/side-panel";
import { WorkspaceCommandHeader } from "@/components/layout/workspace/workspace-command-header";
import { QuickNoteButton } from "@/components/notes/QuickNoteButton";
import { Input } from "@/components/ui/forms/input";
import { SegmentedControl } from "@/components/ui/forms/segmented-control";
import { QueryErrorCard } from "@/components/ui/feedback/query-error-card";
import {
 Select,
 SelectContent,
 SelectItem,
 SelectTrigger,
 SelectValue,
} from "@/components/ui/forms/select";
import { Typography } from "@/components/ui/display/typography";
import { useHanziHomeCatalogQuery } from "@/features/hanzihome/hooks/useHanziHomeCatalogData";
import { useNoteFolders } from "@/features/notes/hooks/useNoteLibrary";
import { useNotesList } from "@/features/notes/hooks/useNotesList";
import { useCreateQuickNote } from "@/features/notes/hooks/useCreateNote";
import { formatQuickNoteDate } from "@/features/notes/note-editor-utils";
import {
 noteLibraryViewSchema,
 readNoteLibraryView,
 setNoteLibraryView,
 subscribeNoteLibraryView,
 type NoteLibraryView,
} from "@/features/notes/local/note-library-view";
import { useRouter } from "@/i18n/navigation";
import { focusModeStore } from "@/stores/shell/focus-mode-store";
import {
 filterNoteLibrary,
 getNoteLibrarySources,
 getNoteLibraryNavigationAfterFolderDelete,
 countNoteLibraryView,
} from "@/features/notes/note-library-utils";
import type { NoteFolder, NoteListItem } from "@/services/notes/notes.service";
import { NoteCategorySchema, type NoteCategory } from "@/types/database";

import { AppLoading } from "@/components/ui/feedback/app-loading";
import { NewNoteStarter } from "./NewNoteStarter";
import { NoteCreateDialog } from "./NoteCreateDialog";
import { NoteImportButton } from "./NoteImportButton";
import { NoteList } from "./NoteList";
import {
 NotesLibraryMiniNavigation,
 NotesLibraryNavigator,
 useNoteLibraryViewLabel,
} from "./NotesLibraryNavigator";
import { buildLessonLookup } from "./noteContext";
import { useNoteContextLabels } from "./useNoteContextLabels";

const emptyNotes: NoteListItem[] = [];
const emptyFolders: NoteFolder[] = [];
const serverView = (): NoteLibraryView => noteLibraryViewSchema.enum.grid;
type NoteCategoryFilter = NoteCategory | "all";

export function NotesWorkspace() {
 const t = useTranslations("Notes");
 const common = useTranslations("Common");
 const locale = useLocale();
 const router = useRouter();
 const quickNote = useCreateQuickNote();
 const createQuickNote = async () => {
  if (quickNote.isPending) return;
  if (focusModeStore.get().enabled) {
   toast.warning(t("quick.focusBlocked"));
   return;
  }
  try {
   const note = await quickNote.mutateAsync(() =>
    t("quick.defaultTitle", { date: formatQuickNoteDate(new Date(), locale) }),
   );
   router.push(note ? `/notes/${note.id}` : "/login");
  } catch {
   toast.error(t("quick.error"));
  }
 };
 const contextLabels = useNoteContextLabels();
 const [searchQuery, setSearchQuery] = useState("");
 const [navigation, setNavigation] = useState<
  Parameters<typeof getNoteLibraryNavigationAfterFolderDelete>[0]
 >({ activeView: "recent", page: 1 });
 const { activeView, page } = navigation;
 const [category, setCategory] = useState<NoteCategoryFilter>("all");
 const [sourceHost, setSourceHost] = useState("all");
 const [navigatorOpen, setNavigatorOpen] = useState(false);
 const view = useSyncExternalStore(subscribeNoteLibraryView, readNoteLibraryView, serverView);
 const deferredSearchQuery = useDeferredValue(searchQuery);
 const searchParams = useSearchParams();
 const isNewAction = searchParams.get("action") === "new";

 const notesQuery = useNotesList();
 const foldersQuery = useNoteFolders();
 const catalogQuery = useHanziHomeCatalogQuery({ includeLessons: true });
 const notes = notesQuery.data ?? emptyNotes;
 const folders = foldersQuery.data ?? emptyFolders;
 const lessonLookup = useMemo(
  () => buildLessonLookup(catalogQuery.data?.lessons ?? []),
  [catalogQuery.data?.lessons],
 );
 const activeViewLabel = useNoteLibraryViewLabel(activeView, folders);
 const folderNames = useMemo(
  () => new Map(folders.map((folder) => [folder.id, folder.name])),
  [folders],
 );
 const sourceOptions = useMemo(() => getNoteLibrarySources(notes, locale), [locale, notes]);

 const filteredNotes = useMemo(
  () =>
   filterNoteLibrary(notes, {
    view: activeView,
    category,
    sourceHost,
    searchQuery: deferredSearchQuery,
    lessonLookup,
    contextLabels,
    folderNames,
   }),
  [
   activeView,
   category,
   contextLabels,
   deferredSearchQuery,
   folderNames,
   lessonLookup,
   notes,
   sourceHost,
  ],
 );

 if (isNewAction) return <NewNoteStarter />;

 if (notesQuery.isPending || foldersQuery.isPending) {
  return <AppLoading variant="page" />;
 }

 const libraryError =
  notesQuery.isError || foldersQuery.isError ? (
   <div className="shrink-0 p-4 sm:p-6">
    <QueryErrorCard
     title={t("loadError.title")}
     description={t("loadError.description")}
     retryLabel={common("actions.retry")}
     onRetry={() => {
      void Promise.all([notesQuery.refetch(), foldersQuery.refetch()]);
     }}
    />
   </div>
  ) : null;
 if (libraryError && (!notesQuery.data || !foldersQuery.data)) return libraryError;

 const chooseView = (nextView: typeof activeView) => {
  setNavigation({ activeView: nextView, page: 1 });
 };
 const navigator = (
  <NotesLibraryNavigator
   notes={notes}
   folders={folders}
   activeView={activeView}
   onViewChange={chooseView}
   onFolderDeleted={(folderId) => {
    setNavigation((current) => getNoteLibraryNavigationAfterFolderDelete(current, folderId));
   }}
   onNavigate={() => setNavigatorOpen(false)}
  />
 );

 return (
  <div className="flex h-full min-h-0 flex-col overflow-hidden bg-bg-primary">
   {libraryError}
   <WorkspaceCommandHeader
    title={t("title")}
    hideTitle
    meta={
     <>
      <Typography as="span" variant="caption" tone="muted" className="hidden xl:inline">
       {t("count", { count: notes.length })}
      </Typography>
      <SidePanelTrigger
       label={t("openLibrary")}
       icon={<Library />}
       meta={countNoteLibraryView(notes, activeView)}
       className="w-auto max-w-full xl:hidden"
       onClick={() => setNavigatorOpen(true)}
      >
       {activeViewLabel}
      </SidePanelTrigger>
     </>
    }
    description={t("description")}
    search={
     <div className="relative min-w-0">
      <Search
       aria-hidden="true"
       className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-text-muted"
      />
      <Input
       value={searchQuery}
       onChange={(event) => {
        setSearchQuery(event.target.value);
        setNavigation((current) => ({ ...current, page: 1 }));
       }}
       aria-label={t("searchLabel")}
       placeholder={t("searchPlaceholder")}
       density="compact"
       surface="card"
       adornment="start"
      />
     </div>
    }
    controls={
     <>
      <QuickNoteButton
       variant="ghost"
       compactOnTablet
       isCreating={quickNote.isPending}
       onCreate={() => void createQuickNote()}
      />
      <NoteImportButton compactOnTablet />
      <NoteCreateDialog compactOnTablet folders={folders} />
     </>
    }
   >
    <div
     role="group"
     aria-label={t("filters.title")}
     className="grid min-w-0 grid-cols-[minmax(0,1.17fr)_minmax(0,1fr)_auto] items-center gap-1.5 sm:flex sm:gap-2"
    >
     <span className="hidden items-center gap-1.5 text-foreground-muted sm:flex">
      <Filter aria-hidden="true" className="size-4" />
      <Typography as="span" variant="caption" tone="muted">
       {t("filters.title")}
      </Typography>
     </span>
     <Select
      value={category}
      onValueChange={(value) => {
       if (value === "all") {
        setCategory("all");
        setNavigation((current) => ({ ...current, page: 1 }));
        return;
       }
       const nextCategory = NoteCategorySchema.safeParse(value);
       if (nextCategory.success) {
        setCategory(nextCategory.data);
        setNavigation((current) => ({ ...current, page: 1 }));
       }
      }}
     >
      <SelectTrigger size="sm" variant="outline" className="w-full min-w-0 sm:w-auto">
       <SelectValue />
      </SelectTrigger>
      <SelectContent>
       <SelectItem value="all">{t("filters.allCategories")}</SelectItem>
       <SelectItem value="general">{t("filters.categories.general")}</SelectItem>
       <SelectItem value="grammar">{t("filters.categories.grammar")}</SelectItem>
       <SelectItem value="vocabulary">{t("filters.categories.vocabulary")}</SelectItem>
       <SelectItem value="culture">{t("filters.categories.culture")}</SelectItem>
      </SelectContent>
     </Select>
     <Select
      value={sourceHost}
      onValueChange={(value) => {
       setSourceHost(value);
       setNavigation((current) => ({ ...current, page: 1 }));
      }}
     >
      <SelectTrigger size="sm" variant="outline" className="w-full min-w-0 sm:w-auto">
       <SelectValue />
      </SelectTrigger>
      <SelectContent>
       <SelectItem value="all">{t("filters.allSources")}</SelectItem>
       {sourceOptions.map(([host, label]) => (
        <SelectItem key={host} value={host}>
         {label}
        </SelectItem>
       ))}
      </SelectContent>
     </Select>
     <SegmentedControl<NoteLibraryView>
      className="w-auto justify-self-end sm:ml-auto"
      aria-label={t("grid.viewLabel")}
      value={view}
      onChange={setNoteLibraryView}
      layout="wrap"
      iconOnlyOnMobile
      unframed
      items={[
       { key: "grid", label: t("grid.grid"), icon: LayoutGrid },
       { key: "list", label: t("grid.list"), icon: List },
      ]}
     />
    </div>
   </WorkspaceCommandHeader>

   <div className="grid min-h-0 flex-1 xl:grid-cols-[auto_minmax(0,1fr)]">
    <SidePanel
     panelId="notes-library"
     label={t("library")}
     count={notes.length}
     className="hidden xl:flex"
     mini={
      <NotesLibraryMiniNavigation
       folders={folders}
       activeView={activeView}
       onViewChange={chooseView}
      />
     }
    >
     {navigator}
    </SidePanel>
    <NoteList
     notes={filteredNotes}
     view={view}
     folders={folders}
     lessonLookup={lessonLookup}
     page={page}
     onPageChange={(nextPage) => setNavigation((current) => ({ ...current, page: nextPage }))}
     groupByMonth={activeView === "completed"}
    />
   </div>

   <SidePanelSheet
    open={navigatorOpen}
    onOpenChange={setNavigatorOpen}
    label={t("library")}
    count={notes.length}
   >
    {navigator}
   </SidePanelSheet>
  </div>
 );
}
