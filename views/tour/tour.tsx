"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { queueQuery } from "@/features/queue/api";
import type { QueueItem, QueueResponse } from "@/features/queue/types";
import { useUiStore } from "@/shared/store/ui-store";
import { Button } from "@/shared/ui/button";
import { ProgressBar } from "@/shared/ui/progress-bar";
import { TOUR_STEPS, type TourPlace, type TourStep } from "./steps";
import { useTourStore } from "./tour-store";
import styles from "./tour.module.css";

const POLL_MS = 100;
/** Столько ждём зону. Потом объясняем, почему её не видно. */
const MISSING_AFTER_MS = 4000;
const GAP = 12;
const EDGE = 16;
const SPOT_PADDING = 6;
const NARROW_SCREEN = 700;

interface Layout {
  /** null — подсвечивать нечего, карточка стоит по центру. */
  spot: CSSProperties | null;
  card: CSSProperties | undefined;
  note: string | null;
}

const find = (name: string) => document.querySelector<HTMLElement>(`[data-tour="${name}"]`);

/** Стоит один раз на всё приложение, в AppProviders. */
export function Tour() {
  const isOpen = useTourStore((state) => state.isOpen);
  return isOpen ? <TourDialog /> : null;
}

/** Знакомство с сайтом: само открывает экраны, подсвечивает зону и объясняет её. Данные не меняет. */
function TourDialog() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const step = TOUR_STEPS[index];
  const isLast = index === TOUR_STEPS.length - 1;

  // Тур переключает роль и менеджера, а после себя возвращает всё как было.
  const [initial] = useState(() => {
    const { role, manager } = useUiStore.getState();
    return { role, manager, url: window.location.pathname + window.location.search };
  });
  const { data: queue } = useQuery(queueQuery());
  const { manager, playerId } = pickExample(queue, initial.manager);

  useEffect(() => {
    if (step.place) openPlace(step.place, { manager, playerId }, router.replace);
  }, [step.place, manager, playerId, router]);

  useEffect(() => {
    // Страницу могут закрыть посреди тура, а роль и менеджер сохраняются в браузере.
    const restore = () => restoreUser(initial);
    window.addEventListener("pagehide", restore);
    return () => window.removeEventListener("pagehide", restore);
  }, [initial]);

  const close = () => {
    restoreUser(initial);
    if (currentUrl() !== initial.url) router.replace(initial.url);
    useTourStore.getState().close();
  };

  const dialogRef = useRef<HTMLDialogElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    nextRef.current?.focus();
    return () => dialog?.close();
  }, []);

  const layout = useLayout(step, cardRef);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight" && !isLast) setIndex(index + 1);
    if (event.key === "ArrowLeft" && index > 0) setIndex(index - 1);
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.layer}
      aria-label="Знакомство с сайтом"
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      // Браузер может закрыть окно и сам, если Escape нажали несколько раз подряд.
      onClose={(event) => {
        if (!event.currentTarget.open) close();
      }}
    >
      {/* Разные key: иначе рамка каждый раз прилетала бы из угла экрана. */}
      {layout?.spot ? (
        <div key="spot" className={styles.spot} style={layout.spot} />
      ) : (
        <div key="shade" className={styles.shade} />
      )}
      <div ref={cardRef} className={styles.card} style={layout?.card}>
        <div className={styles.head}>
          <span>{step.chapter}</span>
          <span>
            {index + 1} из {TOUR_STEPS.length}
          </span>
        </div>
        <ProgressBar label="Пройдено шагов" value={index + 1} max={TOUR_STEPS.length} />
        <div className={styles.text} aria-live="polite" aria-atomic>
          <h2>{step.title}</h2>
          {step.text.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {layout?.note && <p className={styles.note}>{layout.note}</p>}
        </div>
        <div className={styles.actions}>
          {!isLast && (
            <Button variant="link" className={styles.skip} onClick={close}>
              Закончить
            </Button>
          )}
          {index > 0 && <Button onClick={() => setIndex(index - 1)}>Назад</Button>}
          <Button ref={nextRef} variant="primary" onClick={() => (isLast ? close() : setIndex(index + 1))}>
            {index === 0 ? "Начать" : isLast ? "Начать работу" : "Дальше"}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/** Открывает вкладку шага, находит зону и следит за ней: страница ещё загружается и меняет размеры. */
function useLayout(step: TourStep, cardRef: { current: HTMLElement | null }) {
  const [layout, setLayout] = useState<Layout | null>(null);

  useLayoutEffect(() => {
    const startedAt = Date.now();
    let isTabOpened = false;
    let scrolledTo: HTMLElement | null = null;

    const update = () => {
      const element = step.target ? find(step.target) : null;
      const isLate = Date.now() - startedAt > MISSING_AFTER_MS;
      let note: string | null = null;

      if (step.target && !element && isLate) {
        note = "Сейчас этой зоны нет на экране: она появится, когда вы загрузите данные в разделе «Данные и анализ».";
      }
      if (element && step.tab) {
        const tab = find(`tab-${step.tab}`);
        if (tab && !isTabOpened) {
          isTabOpened = true;
          tab.click();
        }
        if (!tab) note = "Сейчас этой вкладки нет: она появится после AI-анализа переписки.";
      }
      if (element && element !== scrolledTo) {
        scrolledTo = element;
        const isTall = element.offsetHeight > window.innerHeight / 2 || window.innerWidth <= NARROW_SCREEN;
        window.scrollTo(0, 0);
        element.scrollIntoView({ block: isTall ? "start" : "center" });
      }

      const next: Layout = { note, ...place(element, cardRef.current) };
      setLayout((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
    };

    update();
    const timer = window.setInterval(update, POLL_MS);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [step, cardRef]);

  return layout;
}

/** Ставит карточку рядом с зоной: сбоку, под ней или над ней. Если места нет, прижимает к углу экрана. */
function place(element: HTMLElement | null, card: HTMLElement | null): Pick<Layout, "spot" | "card"> {
  if (!element || !card) return { spot: null, card: undefined };
  const { clientWidth: screenWidth } = document.documentElement;
  const screenHeight = window.innerHeight;
  const rect = element.getBoundingClientRect();
  const left = Math.max(rect.left - SPOT_PADDING, 4);
  const top = Math.max(rect.top - SPOT_PADDING, 4);
  const right = Math.min(rect.right + SPOT_PADDING, screenWidth - 4);
  const bottom = Math.min(rect.bottom + SPOT_PADDING, screenHeight - 4);
  if (right <= left || bottom <= top) return { spot: null, card: undefined };

  const { offsetWidth: width, offsetHeight: height } = card;
  const maxLeft = screenWidth - width - EDGE;
  const maxTop = screenHeight - height - EDGE;
  const clamp = (value: number, max: number) => Math.max(EDGE, Math.min(value, max));

  let position = { left: maxLeft, top: maxTop };
  if (right + GAP <= maxLeft) position = { left: right + GAP, top: clamp(top, maxTop) };
  else if (left - GAP - width >= EDGE) position = { left: left - GAP - width, top: clamp(top, maxTop) };
  else if (bottom + GAP <= maxTop) position = { left: clamp(left, maxLeft), top: bottom + GAP };
  else if (top - GAP - height >= EDGE) position = { left: clamp(left, maxLeft), top: top - GAP - height };

  return {
    spot: { left, top, width: right - left, height: bottom - top },
    card: { margin: 0, left: Math.max(position.left, 0), top: Math.max(position.top, 0) },
  };
}

interface Example {
  manager: string | null;
  playerId: string | null;
}

const isAnalyzed = ({ dialogs }: QueueItem) => dialogs[0]?.analysisState === "completed";

/** Менеджер и игрок для примера. Лучше всего игрок с готовым разбором и без ограничений: у него видны все вкладки. */
function pickExample(queue: QueueResponse | undefined, saved: string | null): Example {
  if (!queue) return { manager: null, playerId: null };
  const best = (items: QueueItem[]) =>
    items.find((item) => isAnalyzed(item) && item.restrictions.length === 0) ??
    items.find(isAnalyzed) ??
    items.find(({ dialogs }) => dialogs.length > 0) ??
    items[0];
  const manager = saved && queue.managers.includes(saved) ? saved : (best(queue.items)?.managers[0] ?? queue.managers[0] ?? null);
  const own = queue.items.filter(({ managers }) => manager !== null && managers.includes(manager));
  return { manager, playerId: (best(own) ?? best(queue.items))?.playerId ?? null };
}

const currentUrl = () => window.location.pathname + window.location.search;

function openPlace(placeName: TourPlace, { manager, playerId }: Example, replace: (url: string) => void) {
  const { setRole, setManager } = useUiStore.getState();
  if (placeName === "home" || placeName === "player") {
    setRole("manager");
    if (manager) setManager(manager);
  }
  if (placeName === "team") {
    setRole("lead");
    setManager(null);
  }
  const urls: Record<TourPlace, string> = {
    home: "/",
    player: playerId ? `/?player=${encodeURIComponent(playerId)}` : "/",
    team: "/",
    dashboard: "/dashboard",
    data: "/data",
  };
  // replace, а не push: после тура кнопка «Назад» в браузере работает как раньше.
  if (currentUrl() !== urls[placeName]) replace(urls[placeName]);
}

function restoreUser({ role, manager }: Pick<ReturnType<typeof useUiStore.getState>, "role" | "manager">) {
  const { setRole, setManager } = useUiStore.getState();
  setRole(role);
  setManager(manager);
}
