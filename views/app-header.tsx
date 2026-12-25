"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { formatDate } from "@/shared/lib/format-date";
import { Button } from "@/shared/ui/button";
import { Hint } from "@/shared/ui/hint";
import { ThemeSelect } from "@/shared/ui/theme-select";
import styles from "./app-header.module.css";
import { useTourStore } from "./tour/tour-store";

const SECTIONS = [
  { href: "/", title: "Рабочее место", hint: "Кому ответить, переписка с игроком и советы AI." },
  { href: "/dashboard", title: "Дашборд", hint: "Цифры по всем чатам и рассылка сразу многим игрокам." },
  { href: "/data", title: "Данные и анализ", hint: "Здесь загружают файлы с игроками и переписками и запускают AI-анализ." },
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
  const openTour = useTourStore((state) => state.open);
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
      <nav className={styles.nav} data-tour="sections" aria-label="Разделы">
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
      <div className={styles.controls} data-tour="settings">
        {asOf && (
          <span className={styles.date}>
            <Hint text="Приложение считает этот день сегодняшним, когда напоминает о делах, днях рождения и контактах за неделю. Чтобы обновить дату, загрузите новые файлы.">
              Данные на {formatDate(asOf)}
            </Hint>
          </span>
        )}
        {children}
        <ThemeSelect />
        <Button
          aria-haspopup="dialog"
          data-hint="Короткое знакомство с сайтом: покажем каждую зону и объясним, зачем она нужна."
          onClick={openTour}
        >
          Как это работает
        </Button>
      </div>
    </header>
  );
}
