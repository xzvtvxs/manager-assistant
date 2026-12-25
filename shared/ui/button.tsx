import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

export function Button({ primary, className, ...props }: ComponentProps<"button"> & { primary?: boolean }) {
  return <button type="button" className={cn(styles.button, primary && styles.primary, className)} {...props} />;
}
