"use client";

import { useUiStore, useUiStoreReady, type Theme } from "@/shared/store/ui-store";
import { Select, toOptions } from "./select";

const THEME_OPTIONS = toOptions<Theme>({
  system: "Системная тема",
  light: "Светлая тема",
  dark: "Тёмная тема",
});

export function ThemeSelect() {
  const isReady = useUiStoreReady();
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);
  if (!isReady) return null;

  return (
    <Select
      label="Тема"
      hideLabel
      hint="Светлое или тёмное оформление. Выбор сохраняется в этом браузере."
      options={THEME_OPTIONS}
      value={theme}
      onChange={setTheme}
    />
  );
}
