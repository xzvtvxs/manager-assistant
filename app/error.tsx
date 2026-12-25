"use client";

import styles from "./page.module.css";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className={styles.main} role="alert">
      <h1>Не удалось открыть страницу</h1>
      <p>Попробуйте ещё раз. Если ошибка повторится, проверьте лог приложения.</p>
      <div>
        <button type="button" className={styles.button} onClick={reset}>
          Повторить
        </button>
      </div>
    </main>
  );
}
