import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

interface Props extends ComponentProps<"div"> {
  /** li — в списке, section и article — самостоятельный блок. */
  as?: "div" | "li" | "section" | "article";
  size?: "medium" | "large";
  /** Дело закрыто или неактивно. */
  isMuted?: boolean;
}

export function Card({ as = "div", size = "medium", isMuted, className, ...props }: Props) {
  // Атрибуты у этих элементов общие, отличается только тип ref.
  const Tag = as as "div";
  return (
    <Tag className={cn(styles.card, size === "large" && styles.cardLarge, isMuted && styles.cardMuted, className)} {...props} />
  );
}
