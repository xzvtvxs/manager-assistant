import { useEffect, useId, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode } from "react";
import styles from "./ui.module.css";

const SHOW_DELAY_MS = 350;
const WIDTH = 280;
const GAP = 6;
/** Если снизу меньше места, подсказка открывается над элементом. */
const MIN_SPACE_BELOW = 140;

/** Эти клавиши открывают список или закрывают окно: подсказка была бы лишней. */
const HIDING_KEYS = ["Escape", "Enter", " ", "ArrowDown", "ArrowUp"];

const CONTROLS = "button, select, textarea, input";
const findTarget = (node: EventTarget) => (node as Element).closest<HTMLElement>("[data-hint]");

/** Пояснение к тексту или метке. Кнопкам и полям достаточно атрибута data-hint. */
export function Hint({ text, children }: { text: string; children: ReactNode }) {
  return (
    <span className={styles.hinted} data-hint={text} tabIndex={0}>
      {children}
    </span>
  );
}

/**
 * Показывает пояснения для всех элементов с data-hint внутри. Стоит один раз на всё приложение, в AppProviders.
 * Мышь — наведение, клавиатура — фокус, касание — нажатие на метку (у кнопок касание сразу выполняет действие).
 */
export function HintLayer({ children }: { children: ReactNode }) {
  const popupId = useId();
  const [popup, setPopup] = useState<{ target: HTMLElement; rect: DOMRect } | null>(null);
  const hovered = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const show = (target: HTMLElement) => {
    // За время задержки элемент мог исчезнуть, например после перехода на другую страницу.
    if (target.isConnected) setPopup({ target, rect: target.getBoundingClientRect() });
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setPopup(null);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const target = popup?.target;
  useEffect(() => {
    if (!target) return;
    const follow = () => setPopup(target.isConnected ? { target, rect: target.getBoundingClientRect() } : null);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [target]);

  const handlePointerOver = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const next = findTarget(event.target);
    if (next === hovered.current) return;
    hovered.current = next;
    hide();
    if (next) timer.current = window.setTimeout(() => show(next), SHOW_DELAY_MS);
  };

  const handlePointerLeave = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    hovered.current = null;
    hide();
  };

  const handlePointerDown = (event: PointerEvent) => {
    hide();
    const next = findTarget(event.target);
    if (event.pointerType === "touch" && next && !(event.target as Element).closest(CONTROLS)) show(next);
  };

  const handleFocus = (event: FocusEvent) => {
    const next = findTarget(event.target);
    // Поле ввода получает :focus-visible и от мыши, а подсказка мешала бы печатать.
    if (!next || event.target.matches("textarea") || !event.target.matches(":focus-visible")) return;
    event.target.setAttribute("aria-describedby", popupId);
    show(next);
  };

  const handleBlur = (event: FocusEvent) => {
    if (event.target.getAttribute("aria-describedby") === popupId) event.target.removeAttribute("aria-describedby");
    hide();
  };

  return (
    <div
      className={styles.hintLayer}
      onPointerOver={handlePointerOver}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={(event) => {
        if (HIDING_KEYS.includes(event.key)) hide();
      }}
    >
      {children}
      {popup && (
        <div
          // popover рисуется поверх всего, в том числе над модальным окном.
          ref={showOnTop}
          popover="manual"
          id={popupId}
          role="tooltip"
          className={styles.hintPopup}
          style={position(popup.rect)}
        >
          {popup.target.dataset.hint}
        </div>
      )}
    </div>
  );
}

const showOnTop = (element: HTMLElement | null) => element?.showPopover();

function position(rect: DOMRect) {
  const left = Math.max(8, Math.min(rect.left, document.documentElement.clientWidth - WIDTH - 8));
  const below = window.innerHeight - rect.bottom >= MIN_SPACE_BELOW;
  return { left, maxWidth: WIDTH, ...(below ? { top: rect.bottom + GAP } : { bottom: window.innerHeight - rect.top + GAP }) };
}
