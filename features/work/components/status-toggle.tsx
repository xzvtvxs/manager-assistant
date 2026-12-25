import type { StepStatus } from "@/shared/server/generated/prisma/enums";
import { SegmentedControl } from "@/shared/ui/segmented-control";

const OPTIONS = [
  { value: "done", label: "Выполнено", hint: "Отметить, что это сделано. Повторное нажатие снимает отметку." },
  {
    value: "skipped",
    label: "Пропустить",
    hint: "Закрыть без выполнения, если это не нужно. Повторное нажатие снимает отметку.",
  },
] as const;

interface Props {
  /** Что отмечается, для программ чтения с экрана. */
  label: string;
  status: StepStatus;
  disabled: boolean;
  onChange: (status: StepStatus) => void;
}

/** Повторное нажатие снимает отметку. */
export function StatusToggle({ label, status, disabled, onChange }: Props) {
  return (
    <SegmentedControl<StepStatus>
      label={label}
      options={OPTIONS}
      selected={[status]}
      disabled={disabled}
      onToggle={(value) => onChange(status === value ? "todo" : value)}
    />
  );
}
