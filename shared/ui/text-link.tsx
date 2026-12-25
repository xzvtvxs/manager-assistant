import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

/** Ссылка на другую страницу приложения. */
export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link className={cn(styles.link, className)} {...props} />;
}
