import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Role = "manager" | "lead";

interface UiState {
  role: Role;
  /** null — менеджер ещё не выбран. */
  manager: string | null;
  /** Правки ответа, которые ещё не отмечены использованными, по ID диалога. */
  replyDrafts: Record<string, string>;
  setRole: (role: Role) => void;
  setManager: (manager: string | null) => void;
  setReplyDraft: (dialogId: string, text: string) => void;
  clearReplyDraft: (dialogId: string) => void;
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
      setReplyDraft: (dialogId, text) =>
        set((state) => ({ replyDrafts: { ...state.replyDrafts, [dialogId]: text } })),
      clearReplyDraft: (dialogId) =>
        set((state) => {
          const replyDrafts = { ...state.replyDrafts };
          delete replyDrafts[dialogId];
          return { replyDrafts };
        }),
    }),
    // Восстановление запускает AppProviders, чтобы разметка сервера и клиента совпала.
    { name: "vip-assistant-ui", skipHydration: true },
  ),
);
