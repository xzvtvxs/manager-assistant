import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./popup.module.css";
import { usePopup } from "./use-popup";

export interface SelectOption<Value extends string> {
  value: Value;
  label: string;
}

interface Props<Value extends string> {
  label: string;
  /** Подпись остаётся только для программ чтения с экрана. */
  hideLabel?: boolean;
  hint?: string;
  options: readonly SelectOption<Value>[];
  /** Если такого варианта нет, показывается placeholder. */
  value: Value | null;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  onChange: (value: Value) => void;
}

/** Пауза, после которой набор букв для поиска начинается заново. */
const TYPING_PAUSE_MS = 600;

/** Варианты из справочника «значение — название». */
export const toOptions = <Value extends string>(titles: Record<Value, string>) =>
  Object.entries<string>(titles).map(([value, label]) => ({ value: value as Value, label }));

/** Выпадающий список. Фокус всегда остаётся на кнопке, активный вариант передаёт aria-activedescendant. */
export function Select<Value extends string>(props: Props<Value>) {
  const { label, hideLabel, hint, options, value, placeholder = "Не выбрано", disabled, className, onChange } = props;
  const listId = useId();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const isOpen = activeIndex !== null && !disabled;
  const close = () => setActiveIndex(null);
  const { anchorRef, popupRef } = usePopup<HTMLUListElement>(isOpen, close);
  const typed = useRef({ text: "", at: 0 });

  const selectedIndex = options.findIndex((option) => option.value === value);
  const optionId = (index: number) => `${listId}-${index}`;

  useEffect(() => {
    if (!isOpen) return;
    popupRef.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeIndex, popupRef]);

  const open = () => setActiveIndex(Math.max(0, selectedIndex));
  const choose = (index: number) => {
    close();
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
  };

  /** Набор первых букв переводит к подходящему варианту. */
  const findTyped = (key: string, timeStamp: number) => {
    const isContinued = timeStamp - typed.current.at < TYPING_PAUSE_MS;
    const text = (isContinued ? typed.current.text : "") + key.toLowerCase();
    typed.current = { text, at: timeStamp };
    return options.findIndex((option) => option.label.toLowerCase().startsWith(text));
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    const { key } = event;
    if (event.ctrlKey || event.metaKey || (event.altKey && !key.startsWith("Arrow"))) return;
    const isTyping = key.length === 1 && (key !== " " || event.timeStamp - typed.current.at < TYPING_PAUSE_MS);

    if (isTyping) {
      event.preventDefault();
      const index = findTyped(key, event.timeStamp);
      if (index >= 0) setActiveIndex(index);
      else if (!isOpen) open();
      return;
    }
    if (!isOpen) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(key)) {
        event.preventDefault();
        open();
      }
      return;
    }
    if (key === "Tab") return choose(activeIndex);
    const last = options.length - 1;
    const targets: Record<string, number> = {
      ArrowDown: Math.min(last, activeIndex + 1),
      ArrowUp: Math.max(0, activeIndex - 1),
      Home: 0,
      End: last,
    };
    if (key in targets) setActiveIndex(targets[key]);
    else if (key === "Enter" || key === " ") choose(activeIndex);
    else if (key === "Escape") close();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  return (
    <div className={cn(styles.field, className)}>
      <div className={styles.label} data-hint={hint}>
        {!hideLabel && (
          <span aria-hidden onClick={() => anchorRef.current?.focus()}>
            {label}
          </span>
        )}
        <button
          ref={anchorRef}
          type="button"
          role="combobox"
          className={styles.trigger}
          aria-label={label}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-activedescendant={isOpen ? optionId(activeIndex) : undefined}
          disabled={disabled}
          onClick={() => (isOpen ? close() : open())}
          onBlur={close}
          onKeyDown={handleKeyDown}
        >
          <span className={cn(styles.value, selectedIndex < 0 && styles.placeholder)}>
            {options[selectedIndex]?.label ?? placeholder}
          </span>
          <span className={styles.arrow} aria-hidden />
        </button>
      </div>
      {isOpen && (
        <ul
          ref={popupRef}
          id={listId}
          popover="manual"
          role="listbox"
          aria-label={label}
          className={cn(styles.popup, styles.list)}
          // Фокус не уходит с кнопки, поэтому нажатие в списке не закрывает его раньше выбора.
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((option, index) => (
            <li
              key={option.value}
              id={optionId(index)}
              role="option"
              className={styles.option}
              aria-selected={index === selectedIndex}
              data-active={index === activeIndex || undefined}
              onPointerMove={() => setActiveIndex(index)}
              onClick={() => choose(index)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
