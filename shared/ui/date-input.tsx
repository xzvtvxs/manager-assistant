import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { addMonths, localToday, monthDays } from "@/shared/lib/calendar";
import { cn } from "@/shared/lib/cn";
import { addDays, formatDate } from "@/shared/lib/format-date";
import { Button } from "./button";
import styles from "./popup.module.css";
import { usePopup } from "./use-popup";

interface Props {
  label: string;
  hideLabel?: boolean;
  hint?: string;
  /** YYYY-MM-DD. Пустая строка — дата не выбрана. */
  value: string;
  /** Более ранние дни выбрать нельзя. */
  min?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

const formatMonth = (date: string) =>
  new Date(date).toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
const formatFull = (date: string) =>
  new Date(date).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Выбор даты в календаре. */
export function DateInput({ label, hideLabel, hint, value, min, disabled, onChange }: Props) {
  /** День, на котором стоит фокус. Он же задаёт показанный месяц. null — календарь закрыт. */
  const [cursor, setCursor] = useState<string | null>(null);
  const isOpen = cursor !== null && !disabled;
  const close = () => setCursor(null);
  const { anchorRef, popupRef } = usePopup<HTMLDivElement>(isOpen, close);
  /** Кнопки месяцев оставляют фокус на себе, остальное переводит его на день. */
  const movesFocus = useRef(false);

  useEffect(() => {
    if (!cursor || !movesFocus.current) return;
    movesFocus.current = false;
    popupRef.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus({ preventScroll: true });
  }, [cursor, popupRef]);

  const clamp = (date: string) => (min && date < min ? min : date);
  const focusDay = (date: string) => {
    movesFocus.current = true;
    setCursor(clamp(date));
  };
  const closeToButton = () => {
    close();
    anchorRef.current?.focus();
  };
  const pick = (date: string) => {
    onChange(date);
    closeToButton();
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    closeToButton();
  };
  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    const next = event.relatedTarget;
    if (next && next !== anchorRef.current && !event.currentTarget.contains(next)) close();
  };

  return (
    <div className={styles.field}>
      <div className={styles.label} data-hint={hint}>
        {!hideLabel && (
          <span aria-hidden onClick={() => anchorRef.current?.focus()}>
            {label}
          </span>
        )}
        <button
          ref={anchorRef}
          type="button"
          className={styles.trigger}
          aria-label={`${label}: ${value ? formatFull(value) : "не выбрана"}`}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          disabled={disabled}
          onClick={() => (isOpen ? close() : focusDay(value || min || localToday()))}
        >
          <span className={cn(styles.value, !value && styles.placeholder)}>
            {value ? formatDate(value) : "Выберите дату"}
          </span>
          <span className={styles.arrow} aria-hidden />
        </button>
      </div>
      {isOpen && (
        <div
          ref={popupRef}
          popover="manual"
          role="dialog"
          aria-label={label}
          className={cn(styles.popup, styles.calendar)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        >
          <div className={styles.month}>
            <Button
              size="small"
              aria-label="Предыдущий месяц"
              disabled={min !== undefined && cursor.slice(0, 7) <= min.slice(0, 7)}
              onClick={() => setCursor(clamp(addMonths(cursor, -1)))}
            >
              ‹
            </Button>
            <strong aria-live="polite">{formatMonth(cursor)}</strong>
            <Button size="small" aria-label="Следующий месяц" onClick={() => setCursor(addMonths(cursor, 1))}>
              ›
            </Button>
          </div>
          <Days cursor={cursor} value={value} min={min} onMove={focusDay} onPick={pick} />
          {value && (
            <Button size="small" onClick={() => pick("")}>
              Очистить
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

interface DaysProps {
  cursor: string;
  value: string;
  min?: string;
  onMove: (date: string) => void;
  onPick: (date: string) => void;
}

function Days({ cursor, value, min, onMove, onPick }: DaysProps) {
  const month = cursor.slice(0, 7);

  const handleKeyDown = (event: KeyboardEvent) => {
    const weekday = (new Date(cursor).getUTCDay() + 6) % 7;
    const targets: Record<string, string> = {
      ArrowLeft: addDays(cursor, -1),
      ArrowRight: addDays(cursor, 1),
      ArrowUp: addDays(cursor, -7),
      ArrowDown: addDays(cursor, 7),
      Home: addDays(cursor, -weekday),
      End: addDays(cursor, 6 - weekday),
      PageUp: addMonths(cursor, -1),
      PageDown: addMonths(cursor, 1),
    };
    const target = targets[event.key];
    if (!target) return;
    event.preventDefault();
    onMove(target);
  };

  return (
    <div className={styles.days} role="group" aria-label={formatMonth(cursor)} onKeyDown={handleKeyDown}>
      {WEEKDAYS.map((day) => (
        <span key={day} className={styles.weekday} aria-hidden>
          {day}
        </span>
      ))}
      {monthDays(month).map((date) => (
        <button
          key={date}
          type="button"
          data-date={date}
          className={cn(styles.day, !date.startsWith(month) && styles.otherMonth)}
          aria-label={formatFull(date)}
          aria-pressed={date === value}
          tabIndex={date === cursor ? 0 : -1}
          disabled={min !== undefined && date < min}
          onClick={() => onPick(date)}
        >
          {Number(date.slice(8))}
        </button>
      ))}
    </div>
  );
}
