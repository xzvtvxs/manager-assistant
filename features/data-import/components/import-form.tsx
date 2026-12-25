"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/client";
import { importFiles } from "../api";
import styles from "./import-form.module.css";

export function ImportForm() {
  const queryClient = useQueryClient();
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: importFiles,
    onSuccess: () => queryClient.invalidateQueries(),
  });

  return (
    <section className={styles.section} aria-labelledby="import-title">
      <h2 id="import-title">Загрузка данных</h2>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          mutate(new FormData(event.currentTarget));
        }}
      >
        <label className={styles.field}>
          Диалоги (dialogs.json)
          <input type="file" name="dialogs" accept=".json,application/json" required disabled={isPending} />
        </label>
        <label className={styles.field}>
          Игроки (players.csv)
          <input type="file" name="players" accept=".csv,text/csv" required disabled={isPending} />
        </label>
        <button type="submit" className={styles.button} disabled={isPending}>
          {isPending ? "Загружаем…" : "Загрузить"}
        </button>
      </form>

      {data && (
        <p role="status">
          Загружено: игроков {data.players}, диалогов {data.dialogs}, сообщений {data.messages}. Новых диалогов:{" "}
          {data.newDialogs}, изменившихся: {data.changedDialogs}.
        </p>
      )}
      {error && (
        <div role="alert">
          <p>{error.message}</p>
          {error instanceof ApiError && error.details.length > 0 && (
            <ul className={styles.details}>
              {error.details.map((detail, index) => (
                <li key={index}>{detail}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
