import { useId, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import styles from "./ui.module.css";

export interface Tab<Id extends string> {
  id: Id;
  title: string;
  /** Пояснение, что внутри. Показывает HintLayer. */
  hint?: string;
  /** Сколько дел ещё открыто. 0 не показывается. */
  openCount?: number;
  content: ReactNode;
}

interface Props<Id extends string> {
  label: string;
  tabs: Tab<Id>[];
  activeId: Id;
  onChange: (id: Id) => void;
  /** Закреплено над вкладками и видно на каждой из них. */
  header?: ReactNode;
}

export function Tabs<Id extends string>({ label, tabs, activeId, onChange, header }: Props<Id>) {
  const baseId = useId();
  const tabId = (id: Id) => `${baseId}-tab-${id}`;
  const panelId = (id: Id) => `${baseId}-panel-${id}`;

  const handleKeyDown = (event: KeyboardEvent) => {
    const index = tabs.findIndex(({ id }) => id === activeId);
    const targets: Record<string, number> = {
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      ArrowRight: (index + 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const target = tabs[targets[event.key]];
    if (!target) return;
    event.preventDefault();
    onChange(target.id);
    document.getElementById(tabId(target.id))?.focus();
  };

  return (
    <>
      <div className={styles.tabsHeader}>
        {header}
        <div className={styles.tabList} role="tablist" aria-label={label} onKeyDown={handleKeyDown}>
          {tabs.map(({ id, title, hint, openCount = 0 }) => (
            <button
              key={id}
              id={tabId(id)}
              type="button"
              role="tab"
              className={styles.tab}
              data-hint={hint}
              data-tour={`tab-${id}`}
              aria-selected={id === activeId}
              aria-controls={panelId(id)}
              aria-label={openCount > 0 ? `${title}, открыто: ${openCount}` : undefined}
              tabIndex={id === activeId ? 0 : -1}
              onClick={() => onChange(id)}
            >
              {title}
              {openCount > 0 && <span className={cn(styles.badge, styles.tabCount)}>{openCount}</span>}
            </button>
          ))}
        </div>
      </div>
      {/* Скрытые вкладки остаются в дереве, чтобы не терялся недописанный текст. */}
      {tabs.map(({ id, content }) => (
        <div
          key={id}
          id={panelId(id)}
          role="tabpanel"
          className={styles.tabPanel}
          aria-labelledby={tabId(id)}
          hidden={id !== activeId}
        >
          {content}
        </div>
      ))}
    </>
  );
}
