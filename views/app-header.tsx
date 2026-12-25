"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { formatDate } from "@/shared/lib/format-date";
import { Hint } from "@/shared/ui/hint";
import { ThemeSelect } from "@/shared/ui/theme-select";
import styles from "./app-header.module.css";

const SECTIONS = [
  { href: "/", title: "Рабочее место", hint: "Очередь игроков, переписка и подсказки ассистента." },
  { href: "/dashboard", title: "Дашборд", hint: "Общая статистика по чатам и массовая рассылка." },
  { href: "/data", title: "Данные и анализ", hint: "Загрузка файлов и запуск AI-анализа." },
];

interface Props {
  /** Дата загруженных данных. */
  asOf?: string | null;
  /** Настройки, которые нужны только этой странице. */
  children?: ReactNode;
}

/** Общий хедер всех страниц: разделы слева, настройки справа. */
export function AppHeader({ asOf, children }: Props) {
  const pathname = usePathname();
  const headerRef = useRef<HTMLElement>(null);

  // Высота зависит от переносов строк, а от неё — где останавливаются другие прилипающие блоки.
  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => root.style.setProperty("--header-height", `${header.offsetHeight}px`));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return (
    <header ref={headerRef} className={styles.header}>
      <span className={styles.brand}>
        <span className={styles.logo} aria-hidden>
          V
        </span>
        VIP Assistant
      </span>
      <nav className={styles.nav} aria-label="Разделы">
        {SECTIONS.map(({ href, title, hint }) => (
          <Link
            key={href}
            href={href}
            className={styles.section}
            aria-current={pathname === href ? "page" : undefined}
            data-hint={hint}
          >
            {title}
          </Link>
        ))}
      </nav>
      <div className={styles.controls}>
        {asOf && (
          <span className={styles.date}>
            <Hint text="Эта дата считается сегодняшней: от неё зависят неделя контактов, дни рождения и сигналы. Меняется после загрузки новых файлов.">
              Данные на {formatDate(asOf)}
            </Hint>
          </span>
        )}
        {children}
        <ThemeSelect />
      </div>
    </header>
  );
}
