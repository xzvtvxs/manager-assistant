"use client";

import { Button } from "@/shared/ui/button";
import styles from "./page.module.css";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className={styles.main} role="alert">
      <h1>Не удалось открыть страницу</h1>
      <p>Попробуйте ещё раз. Если ошибка повторится, проверьте лог приложения.</p>
      <div>
        <Button onClick={reset}>Повторить</Button>
      </div>
    </main>
  );
}
