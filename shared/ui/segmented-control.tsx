import { cn } from "@/shared/lib/cn";
import { Button } from "./button";
import styles from "./ui.module.css";

interface Props<Value extends string | number> {
  /** Что выбирается, для программ чтения с экрана. */
  label: string;
  options: readonly { value: Value; label: string; hint?: string }[];
  selected: readonly Value[];
  disabled?: boolean;
  /** Для длинных названий: варианты друг под другом. */
  isVertical?: boolean;
  /** Нажатый вариант. Один или несколько можно выбрать и снимается ли выбор, решает родитель. */
  onToggle: (value: Value) => void;
}

/** Переключатель: все варианты видны сразу. */
export function SegmentedControl<Value extends string | number>(props: Props<Value>) {
  const { label, options, selected, disabled, isVertical, onToggle } = props;
  return (
    <div className={cn(styles.segments, isVertical && styles.vertical)} role="group" aria-label={label}>
      {options.map((option) => (
        <Button
          key={option.value}
          data-hint={option.hint}
          aria-pressed={selected.includes(option.value)}
          disabled={disabled}
          onClick={() => onToggle(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}
