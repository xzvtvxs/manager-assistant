import type { ReactNode } from "react";
import styles from "./fields.module.css";

interface Props {
  checked: boolean;
  disabled?: boolean;
  hint?: string;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

export function Checkbox({ checked, disabled, hint, onChange, children }: Props) {
  return (
    <label className={styles.check} data-hint={hint}>
      <input
        type="checkbox"
        className={styles.checkbox}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}
