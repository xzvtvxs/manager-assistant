import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Role = "manager" | "lead";

interface UiState {
  role: Role;
  /** null — менеджер ещё не выбран. */
  manager: string | null;
  /** Правки ответов, которые ещё не отмечены использованными. Ключ — ID диалога и варианта. */
  replyDrafts: Record<string, string>;
  setRole: (role: Role) => void;
  setManager: (manager: string | null) => void;
  setReplyDraft: (key: string, text: string) => void;
  clearReplyDraft: (key: string) => void;
}

/** Только состояние интерфейса. Данные сервера хранит TanStack Query. */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      role: "manager",
      manager: null,
      replyDrafts: {},
      setRole: (role) => set({ role }),
      setManager: (manager) => set({ manager }),
      setReplyDraft: (key, text) => set((state) => ({ replyDrafts: { ...state.replyDrafts, [key]: text } })),
      clearReplyDraft: (key) =>
        set((state) => {
          const replyDrafts = { ...state.replyDrafts };
          delete replyDrafts[key];
          return { replyDrafts };
        }),
    }),
    // Восстановление запускает AppProviders, чтобы разметка сервера и клиента совпала.
    { name: "vip-assistant-ui", skipHydration: true },
  ),
);

const subscribeToHydration = (onChange: () => void) => useUiStore.persist.onFinishHydration(onChange);
const isHydrated = () => useUiStore.persist.hasHydrated();

/** false, пока сохранённый выбор не восстановлен: иначе на миг виден экран «менеджер не выбран». */
export const useUiStoreReady = () => useSyncExternalStore(subscribeToHydration, isHydrated, () => false);
