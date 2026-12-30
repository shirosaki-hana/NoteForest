import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Note, Tag, UpdateNoteRequest } from '@noteforest/types';
import * as noteApi from '../api/notes';
import { useSnackbarStore } from './snackbarStore';
import { useDialogStore } from './dialogStore';
import i18n from '../i18n';

//------------------------------------------------------------------------------//
// 탭 인터페이스
//------------------------------------------------------------------------------//
export interface NoteTab {
  id: number; // 노트 ID와 동일
  note: Note; // 서버에 마지막으로 저장된 상태
  title: string; // 편집 중인 제목
  content: string; // 편집 중인 내용
}

// 수정되었지만 저장되지 않았는지 여부
export const isTabDirty = (tab: NoteTab): boolean => tab.title !== tab.note.title || tab.content !== tab.note.content;

//------------------------------------------------------------------------------//
// 노트 스토어 State
//------------------------------------------------------------------------------//
interface NoteStoreState {
  // 노트 리스트
  notes: Note[];
  total: number;
  isLoadingNotes: boolean;

  // 태그 리스트
  tags: Tag[];
  isLoadingTags: boolean;

  // 필터 및 검색
  searchQuery: string;
  selectedTagIds: number[];
  limit: number;
  offset: number;

  // 열린 탭들 (편집 중인 노트 데이터의 유일한 원본)
  tabs: NoteTab[];
  activeTabId: number | null;

  loadingNoteId: number | null; // 불러오는 중이며, 완료되면 활성화할 노트
  pendingSaves: number; // 진행 중인 저장 요청 수

  // 사이드바 (모바일)
  isSidebarOpen: boolean;

  // Actions
  loadNotes: () => Promise<void>;
  loadTags: () => Promise<void>;
  setSearchQuery: (query: string) => void;
  setSelectedTagIds: (tagIds: number[]) => void;
  setOffset: (offset: number) => void;

  openNoteInTab: (noteId: number) => Promise<void>;
  closeTab: (tabId: number) => void;
  setActiveTab: (tabId: number) => void;

  setTabTitle: (tabId: number, title: string) => void;
  setTabContent: (tabId: number, content: string) => void;
  saveTab: (tabId: number) => Promise<void>;
  saveTabTitle: (tabId: number) => Promise<void>;
  updateTabTags: (tabId: number, update: (tagNames: string[]) => string[]) => Promise<void>;

  createNewNote: () => Promise<void>;
  importNote: (data: { title: string; content: string; tagNames: string[] }) => Promise<void>;
  deleteNote: (noteId: number) => Promise<void>;

  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  reset: () => void;
}

//------------------------------------------------------------------------------//
// 초기 상태
//------------------------------------------------------------------------------//
const initialState = {
  notes: [],
  total: 0,
  isLoadingNotes: false,
  tags: [],
  isLoadingTags: false,
  searchQuery: '',
  selectedTagIds: [],
  limit: 50,
  offset: 0,
  tabs: [],
  activeTabId: null,
  loadingNoteId: null,
  pendingSaves: 0,
  isSidebarOpen: true,
};

//------------------------------------------------------------------------------//
// 헬퍼 함수: 노트별 저장 요청 직렬화
//------------------------------------------------------------------------------//
// 같은 노트의 저장 요청이 겹치면 늦게 도착한 옛 요청이 최신 내용을 덮어쓸 수 있으므로 순서대로 실행
const saveQueues = new Map<number, Promise<void>>();

const enqueueSave = (noteId: number, task: () => Promise<void>): Promise<void> => {
  const result = (saveQueues.get(noteId) ?? Promise.resolve()).then(task);
  const settled = result
    .catch(() => {})
    .then(() => {
      if (saveQueues.get(noteId) === settled) {
        saveQueues.delete(noteId);
      }
    });
  saveQueues.set(noteId, settled);
  return result;
};

//------------------------------------------------------------------------------//
// 노트 스토어
//------------------------------------------------------------------------------//
export const useNoteStore = create<NoteStoreState>()(
  persist(
    (set, get) => {
      const findTab = (tabId: number) => get().tabs.find(tab => tab.id === tabId);

      const patchTab = (tabId: number, patch: (tab: NoteTab) => Partial<NoteTab>) => {
        set(state => ({ tabs: state.tabs.map(tab => (tab.id === tabId ? { ...tab, ...patch(tab) } : tab)) }));
      };

      // 확인 없이 탭 닫기. 활성 탭을 닫으면 마지막 탭을 활성화
      const forceCloseTab = (tabId: number) => {
        set(state => {
          const tabs = state.tabs.filter(tab => tab.id !== tabId);
          return { tabs, activeTabId: state.activeTabId === tabId ? (tabs.at(-1)?.id ?? null) : state.activeTabId };
        });
      };

      // 서버에 저장하고, 보낸 필드만 탭의 저장된 상태에 반영 (편집 중인 title/content는 건드리지 않음)
      // 앞선 저장이 끝난 시점의 최신 탭 상태로 요청을 만들도록 getChanges는 실행 직전에 호출됨
      const persistTab = (tabId: number, getChanges: (tab: NoteTab) => UpdateNoteRequest): Promise<void> =>
        enqueueSave(tabId, async () => {
          const tab = findTab(tabId);
          if (!tab) return;
          const changes = getChanges(tab);
          if (Object.keys(changes).length === 0) return;

          set(state => ({ pendingSaves: state.pendingSaves + 1 }));
          try {
            const { note: saved } = await noteApi.updateNote(tabId, changes);
            patchTab(tabId, ({ note }) => ({
              note: {
                ...note,
                updatedAt: saved.updatedAt,
                ...(changes.title !== undefined && { title: saved.title }),
                ...(changes.content !== undefined && { content: saved.content }),
                ...(changes.tagNames !== undefined && { tags: saved.tags }),
              },
            }));
          } finally {
            set(state => ({ pendingSaves: state.pendingSaves - 1 }));
          }
        });

      // 빈 제목은 저장할 수 없으므로 마지막으로 저장된 제목으로 되돌림
      const restoreBlankTitle = (tabId: number) => {
        patchTab(tabId, tab => (tab.title.trim() ? {} : { title: tab.note.title }));
      };

      return {
        ...initialState,

        //----------------------------------------------------------------------------//
        // 노트 목록 로드
        //----------------------------------------------------------------------------//
        loadNotes: async () => {
          set({ isLoadingNotes: true });
          try {
            const { searchQuery, selectedTagIds, limit, offset, notes } = get();
            const params = {
              search: searchQuery || undefined,
              tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined,
              limit,
              offset,
            };
            const response = await noteApi.listNotes(params);

            // offset이 0이면 새로 로드 (검색/필터 변경 시)
            // offset이 0보다 크면 기존 노트에 추가 (무한 스크롤)
            const newNotes = offset === 0 ? response.notes : [...notes, ...response.notes];

            set({ notes: newNotes, total: response.total, isLoadingNotes: false });
          } catch {
            set({ isLoadingNotes: false });
            useSnackbarStore.getState().showError(i18n.t('note.store.loadNotesFailed'));
          }
        },

        //----------------------------------------------------------------------------//
        // 태그 목록 로드
        //----------------------------------------------------------------------------//
        loadTags: async () => {
          set({ isLoadingTags: true });
          try {
            const response = await noteApi.listTags();
            set({ tags: response.tags, isLoadingTags: false });
          } catch {
            set({ isLoadingTags: false });
            useSnackbarStore.getState().showError(i18n.t('note.store.loadTagsFailed'));
          }
        },

        //----------------------------------------------------------------------------//
        // 검색 및 필터 설정
        //----------------------------------------------------------------------------//
        setSearchQuery: (query: string) => {
          set({ searchQuery: query, offset: 0 });
          get().loadNotes();
        },

        setSelectedTagIds: (tagIds: number[]) => {
          set({ selectedTagIds: tagIds, offset: 0 });
          get().loadNotes();
        },

        setOffset: (offset: number) => {
          set({ offset });
          get().loadNotes();
        },

        //----------------------------------------------------------------------------//
        // 탭 관리
        //----------------------------------------------------------------------------//
        openNoteInTab: async (noteId: number) => {
          const { activeTabId, loadingNoteId } = get();

          // 이미 열려있는 탭이면 활성화만
          if (findTab(noteId)) {
            get().setActiveTab(noteId);
            return;
          }
          if (loadingNoteId === noteId) return;

          // 새 노트를 열 때 현재 탭의 변경사항은 자동 저장
          const activeTab = activeTabId !== null ? findTab(activeTabId) : undefined;
          if (activeTab && isTabDirty(activeTab)) {
            void get().saveTab(activeTab.id);
          }

          set({ loadingNoteId: noteId });
          try {
            const { note } = await noteApi.getNoteById(noteId);
            set(state => ({
              tabs: state.tabs.some(tab => tab.id === noteId)
                ? state.tabs
                : [...state.tabs, { id: noteId, note, title: note.title, content: note.content }],
              // 기다리는 동안 다른 노트를 선택했다면 그 선택을 유지
              ...(state.loadingNoteId === noteId && { activeTabId: noteId, loadingNoteId: null }),
            }));
          } catch {
            set(state => (state.loadingNoteId === noteId ? { loadingNoteId: null } : {}));
            useSnackbarStore.getState().showError(i18n.t('note.store.loadNoteFailed'));
          }
        },

        closeTab: (tabId: number) => {
          const tab = findTab(tabId);

          // 저장되지 않은 변경사항이 있는 경우 확인 다이얼로그 표시
          if (tab && isTabDirty(tab)) {
            useDialogStore.getState().openDialog({
              title: i18n.t('note.unsavedChanges.title'),
              message: i18n.t('note.unsavedChanges.message'),
              confirmText: i18n.t('note.unsavedChanges.confirm'),
              cancelText: i18n.t('note.unsavedChanges.cancel'),
              onConfirm: () => forceCloseTab(tabId),
            });
            return;
          }

          forceCloseTab(tabId);
        },

        setActiveTab: (tabId: number) => {
          set({ activeTabId: tabId, loadingNoteId: null });
        },

        //----------------------------------------------------------------------------//
        // 탭 편집 및 저장
        //----------------------------------------------------------------------------//
        setTabTitle: (tabId: number, title: string) => {
          patchTab(tabId, () => ({ title }));
        },

        setTabContent: (tabId: number, content: string) => {
          patchTab(tabId, () => ({ content }));
        },

        saveTab: async (tabId: number) => {
          restoreBlankTitle(tabId);
          try {
            await persistTab(tabId, tab => ({
              content: tab.content,
              ...(tab.title !== tab.note.title && { title: tab.title }),
            }));
            get().loadNotes();
            useSnackbarStore.getState().showSuccess(i18n.t('note.store.noteSaved'));
          } catch {
            useSnackbarStore.getState().showError(i18n.t('note.store.saveNoteFailed'));
          }
        },

        saveTabTitle: async (tabId: number) => {
          restoreBlankTitle(tabId);
          const tab = findTab(tabId);
          if (!tab || tab.title === tab.note.title) return;

          try {
            await persistTab(tabId, tab => (tab.title !== tab.note.title ? { title: tab.title } : {}));
            get().loadNotes();
          } catch {
            useSnackbarStore.getState().showError(i18n.t('note.editor.messages.titleUpdateFailed'));
          }
        },

        updateTabTags: async (tabId: number, update: (tagNames: string[]) => string[]) => {
          await persistTab(tabId, tab => ({ tagNames: update(tab.note.tags.map(tag => tag.name)) }));
          get().loadNotes();
          get().loadTags();
        },

        //----------------------------------------------------------------------------//
        // 노트 생성/삭제
        //----------------------------------------------------------------------------//
        createNewNote: async () => {
          try {
            const response = await noteApi.createNote({
              title: 'New Note',
              content: '',
              tagNames: [],
            });

            // 노트 리스트 갱신
            await get().loadNotes();

            // 새 노트를 탭에서 열기
            await get().openNoteInTab(response.note.id);

            useSnackbarStore.getState().showSuccess(i18n.t('note.store.noteCreated'));
          } catch {
            useSnackbarStore.getState().showError(i18n.t('note.store.createNoteFailed'));
          }
        },

        importNote: async (data: { title: string; content: string; tagNames: string[] }) => {
          const response = await noteApi.createNote({
            title: data.title,
            content: data.content,
            tagNames: data.tagNames,
          });

          // 노트 리스트 갱신
          await get().loadNotes();

          // 태그 리스트 갱신
          await get().loadTags();

          // 새 노트를 탭에서 열기
          await get().openNoteInTab(response.note.id);
        },

        deleteNote: async (noteId: number) => {
          await noteApi.deleteNote(noteId);
          // 이미 삭제된 노트이므로 저장 여부를 묻지 않고 닫음
          forceCloseTab(noteId);
          get().loadNotes();
        },

        //----------------------------------------------------------------------------//
        // 사이드바 토글
        //----------------------------------------------------------------------------//
        toggleSidebar: () => {
          set({ isSidebarOpen: !get().isSidebarOpen });
        },

        setSidebarOpen: (open: boolean) => {
          set({ isSidebarOpen: open });
        },

        //----------------------------------------------------------------------------//
        // 리셋
        //----------------------------------------------------------------------------//
        reset: () => {
          set(initialState);
        },
      };
    },
    {
      name: 'note-store',
      version: 1,
      // v0: 탭이 isDirty/isActive와 별도의 title을 저장했고, note가 null이거나 중복된 탭이 있을 수 있었음
      migrate: persisted => {
        const old = persisted as { tabs?: Array<{ id: number; note: Note | null; content: string }>; activeTabId?: number | null };
        const tabs = new Map<number, NoteTab>();
        for (const { id, note, content } of old.tabs ?? []) {
          if (note && !tabs.has(id)) {
            tabs.set(id, { id, note, title: note.title, content });
          }
        }
        const activeTabId = tabs.has(old.activeTabId ?? -1) ? old.activeTabId : ([...tabs.keys()][0] ?? null);
        return { ...old, tabs: [...tabs.values()], activeTabId } as NoteStoreState;
      },
      partialize: state => ({
        // 편집 중인 탭과 내용 저장
        tabs: state.tabs,
        activeTabId: state.activeTabId,

        // 필터와 UI 상태 저장
        searchQuery: state.searchQuery,
        selectedTagIds: state.selectedTagIds,
        isSidebarOpen: state.isSidebarOpen,
      }),
    }
  )
);
