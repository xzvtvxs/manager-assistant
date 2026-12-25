import { create } from "zustand";

interface TourState {
  isOpen: boolean;
  open: () => void;
  close: () => void;
}

/** Открыто ли знакомство с сайтом. Хранится отдельно от страниц: тур переходит между ними. */
export const useTourStore = create<TourState>()((set) => ({
  isOpen: false,
  open: () => set({ isOpen: true }),
  close: () => set({ isOpen: false }),
}));
