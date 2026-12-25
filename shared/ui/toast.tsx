import { useEffect, useRef } from "react";
import { create } from "zustand";
import { cn } from "@/shared/lib/cn";
import styles from "./toast.module.css";

type Tone = "success" | "critical";

interface ToastItem {
  id: number;
  text: string;
  tone: Tone;
}

/** Ошибку читают дольше, чем подтверждение. */
const LIFETIME_MS: Record<Tone, number> = { success: 3500, critical: 8000 };
const MAX_VISIBLE = 3;

const useToasts = create<{ items: ToastItem[] }>()(() => ({ items: [] }));
const remove = (id: number) => useToasts.setState(({ items }) => ({ items: items.filter((item) => item.id !== id) }));
let lastId = 0;

/** Короткое сообщение в углу экрана. Ошибки, которые нужно исправить, показывайте через ErrorMessage. */
export function showToast(text: string, tone: Tone = "success") {
  const id = ++lastId;
  useToasts.setState(({ items }) => ({ items: [...items, { id, text, tone }].slice(-MAX_VISIBLE) }));
  window.setTimeout(() => remove(id), LIFETIME_MS[tone]);
}

/** Копирует текст и сообщает, получилось ли. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    showToast("Скопировано");
  } catch {
    showToast("Не удалось скопировать. Выделите текст и скопируйте вручную.", "critical");
  }
}

/** Стоит один раз на всё приложение, в AppProviders. */
export function Toaster() {
  const items = useToasts((state) => state.items);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = layer.current;
    if (!element || items.length === 0) return;
    // Повторный показ поднимает слой над открытым позже модальным окном.
    element.hidePopover();
    element.showPopover();
  }, [items]);

  return (
    <div ref={layer} popover="manual" className={styles.layer} role="status">
      {items.map(({ id, text, tone }) => (
        <div key={id} className={cn(styles.toast, styles[tone])}>
          <span>{text}</span>
          <button type="button" aria-label="Закрыть сообщение" onClick={() => remove(id)}>
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
