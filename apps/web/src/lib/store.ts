import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Lens } from './mindmap';

export type View =
  | 'home' | 'inbox' | 'explore' | 'categories' | 'collections'
  | 'connections' | 'timeline' | 'search' | 'settings';

export type RailPanel = 'capture' | 'assistant' | 'inbox';
export type InboxTab = 'new' | 'history';

export interface AddCategoryRequest {
  parentId: string | null;
  name?: string;
  /** Called with the new category id, e.g. so a picker can select it. */
  onCreated?: (id: string) => void;
}

interface UIState {
  view: View;
  setView: (v: View) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  /** Mobile/tablet sheet that hosts capture + assistant when the right rail is hidden. */
  /** Wide screens: whether the right rail (assistant + capture) is shown. */
  railOpen: boolean;
  toggleRail: () => void;
  sheet: RailPanel | null;
  setSheet: (p: RailPanel | null) => void;
  captureTick: number;
  requestCapture: () => void;
  inboxTab: InboxTab;
  setInboxTab: (t: InboxTab) => void;
  /** How the map groups items, and an optional second grouping. */
  mapLens: Lens;
  mapThen: Lens | null;
  setMapLens: (lens: Lens) => void;
  setMapThen: (lens: Lens | null) => void;
  /** Group at the centre of the map (category id or value key); null = whole library. */
  mapFocus: string | null;
  setMapFocus: (key: string | null) => void;
  showCategoryInMap: (id: string) => void;
  /** Zoom to a box when it is clicked in the map. */
  autoZoom: boolean;
  setAutoZoom: (on: boolean) => void;
  addCategory: AddCategoryRequest | null;
  openAddCategory: (req: AddCategoryRequest) => void;
  closeAddCategory: () => void;
  selectedId: string | null;
  openResource: (id: string) => void;
  closeResource: () => void;
}

export const isWide = () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches;

export const useUI = create<UIState>()(
  persist(
    (set) => ({
      view: 'home',
      setView: (view) => set({ view, sheet: null }),
      theme: 'dark',
      toggleTheme: () =>
        set((s) => {
          const theme = s.theme === 'dark' ? 'light' : 'dark';
          document.documentElement.classList.toggle('dark', theme === 'dark');
          return { theme };
        }),
      railOpen: true,
      toggleRail: () => set((s) => ({ railOpen: !s.railOpen })),
      sheet: null,
      setSheet: (sheet) => set({ sheet }),
      captureTick: 0,
      requestCapture: () =>
        set((s) => ({ captureTick: s.captureTick + 1, sheet: isWide() && s.railOpen ? null : 'capture' })),
      inboxTab: 'new',
      setInboxTab: (inboxTab) => set({ inboxTab }),
      mapLens: 'category',
      mapThen: null,
      setMapLens: (mapLens) => set((s) => ({ mapLens, mapFocus: null, mapThen: s.mapThen === mapLens ? null : s.mapThen })),
      setMapThen: (mapThen) => set({ mapThen }),
      mapFocus: null,
      setMapFocus: (mapFocus) => set({ mapFocus }),
      showCategoryInMap: (id) => set({ mapLens: 'category', mapFocus: id, view: 'explore', sheet: null }),
      autoZoom: true,
      setAutoZoom: (autoZoom) => set({ autoZoom }),
      addCategory: null,
      openAddCategory: (addCategory) => set({ addCategory }),
      closeAddCategory: () => set({ addCategory: null }),
      selectedId: null,
      openResource: (selectedId) => set({ selectedId }),
      closeResource: () => set({ selectedId: null }),
    }),
    { name: 'ka-ui', partialize: (s) => ({ theme: s.theme, mapLens: s.mapLens, mapThen: s.mapThen, autoZoom: s.autoZoom, railOpen: s.railOpen }) },
  ),
);
