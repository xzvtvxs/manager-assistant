import type { StepStatus } from "@/shared/server/generated/prisma/enums";
import { SegmentedControl } from "@/shared/ui/segmented-control";

const OPTIONS = [
  { value: "done", label: "Выполнено", hint: "Отметить, что вы это сделали. Чтобы снять отметку, нажмите ещё раз." },
  {
    value: "skipped",
    label: "Пропустить",
    hint: "Если этого делать не нужно. Чтобы снять отметку, нажмите ещё раз.",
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
