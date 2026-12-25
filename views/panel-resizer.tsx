import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/shared/lib/cn";
import { DEFAULT_PANEL_WIDTHS, useUiStore, type SidePanel } from "@/shared/store/ui-store";
import styles from "./workspace.module.css";

/** Минимумы повторяют grid-template-columns в workspace.module.css. */
const PANELS = {
  queue: { label: "Ширина очереди", variable: "--queue-width", column: 0, direction: 1, min: 240, max: 560 },
  assistant: {
    label: "Ширина ассистента",
    variable: "--assistant-width",
    column: 2,
    direction: -1,
    min: 320,
    max: 800,
  },
} as const;
const CENTER_MIN = 360;
const KEYBOARD_STEP = 16;

/** Фактические размеры: на узком экране колонка может быть меньше сохранённой ширины. */
function measure(columns: HTMLElement, panel: SidePanel) {
  const { column, min, max } = PANELS[panel];
  const tracks = getComputedStyle(columns).gridTemplateColumns.split(" ").map(parseFloat);
  const width = tracks[column];
  return { width, min, max: Math.max(min, Math.min(max, width + tracks[1] - CENTER_MIN)) };
}

const clamp = (value: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, value)));

/** Граница боковой панели: тянется мышью, двигается стрелками, двойной клик возвращает исходную ширину. */
export function PanelResizer({ panel }: { panel: SidePanel }) {
  const { label, variable, direction, min, max } = PANELS[panel];
  const width = useUiStore((state) => state.panelWidths[panel]);
  const setPanelWidth = useUiStore((state) => state.setPanelWidth);
  const drag = useRef<{ startX: number; start: ReturnType<typeof measure>; next: number | null } | null>(null);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      startX: event.clientX,
      start: measure(event.currentTarget.parentElement!, panel),
      next: null,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || (current.next === null && event.clientX === current.startX)) return;
    const { start, startX } = current;
    current.next = clamp(start.width + (event.clientX - startX) * direction, start.min, start.max);
    // Во время перетаскивания меняем только CSS: без перерисовки React и записи в localStorage на каждый пиксель.
    event.currentTarget.parentElement!.style.setProperty(variable, `${current.next}px`);
  };

  // Срабатывает и при отпускании, и при отмене жеста.
  const handleDragEnd = () => {
    const next = drag.current?.next ?? null;
    drag.current = null;
    if (next !== null) setPanelWidth(panel, next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = measure(event.currentTarget.parentElement!, panel);
    const targets: Record<string, number> = {
      ArrowLeft: current.width - KEYBOARD_STEP * direction,
      ArrowRight: current.width + KEYBOARD_STEP * direction,
      Home: current.min,
      End: current.max,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setPanelWidth(panel, clamp(target, current.min, current.max));
  };

  return (
    <div
      className={cn(styles.resizer, panel === "queue" ? styles.queueResizer : styles.assistantResizer)}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      data-hint="Потяните, чтобы сделать панель шире или уже. Двойной клик вернёт обычную ширину."
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onLostPointerCapture={handleDragEnd}
      onDoubleClick={() => setPanelWidth(panel, DEFAULT_PANEL_WIDTHS[panel])}
      onKeyDown={handleKeyDown}
    />
  );
}
