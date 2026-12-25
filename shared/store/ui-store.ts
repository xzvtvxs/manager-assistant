import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Role = "manager" | "lead";
/** system — как в операционной системе. */
export type Theme = "system" | "light" | "dark";
export type SidePanel = "queue" | "assistant";

/** Ширина боковых панелей в пикселях. */
export const DEFAULT_PANEL_WIDTHS: Record<SidePanel, number> = { queue: 320, assistant: 420 };

/** Тот же ключ записан в скрипте темы в app/layout.tsx. */
const UI_STORAGE_KEY = "vip-assistant-ui";

interface UiState {
  role: Role;
  theme: Theme;
  /** null — менеджер ещё не выбран. */
  manager: string | null;
  /** Правки ответов, которые ещё не отмечены использованными. Ключ — ID диалога и варианта. */
  replyDrafts: Record<string, string>;
  panelWidths: Record<SidePanel, number>;
  setRole: (role: Role) => void;
  setTheme: (theme: Theme) => void;
  setManager: (manager: string | null) => void;
  setReplyDraft: (key: string, text: string) => void;
  clearReplyDraft: (key: string) => void;
  setPanelWidth: (panel: SidePanel, width: number) => void;
}

/** Только состояние интерфейса. Данные сервера хранит TanStack Query. */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      role: "manager",
      theme: "system",
      manager: null,
      replyDrafts: {},
      panelWidths: DEFAULT_PANEL_WIDTHS,
      setRole: (role) => set({ role }),
      setTheme: (theme) => set({ theme }),
      setManager: (manager) => set({ manager }),
      setReplyDraft: (key, text) => set((state) => ({ replyDrafts: { ...state.replyDrafts, [key]: text } })),
      clearReplyDraft: (key) =>
        set((state) => {
          const replyDrafts = { ...state.replyDrafts };
          delete replyDrafts[key];
          return { replyDrafts };
        }),
      setPanelWidth: (panel, width) => set((state) => ({ panelWidths: { ...state.panelWidths, [panel]: width } })),
    }),
    // Восстановление запускает AppProviders, чтобы разметка сервера и клиента совпала.
    { name: UI_STORAGE_KEY, skipHydration: true },
  ),
);

const subscribeToHydration = (onChange: () => void) => useUiStore.persist.onFinishHydration(onChange);
const isHydrated = () => useUiStore.persist.hasHydrated();

/** false, пока сохранённый выбор не восстановлен: иначе на миг виден экран «менеджер не выбран». */
export const useUiStoreReady = () => useSyncExternalStore(subscribeToHydration, isHydrated, () => false);
