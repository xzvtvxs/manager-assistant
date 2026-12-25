"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/client";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { FileInput } from "@/shared/ui/file-input";
import { Hint } from "@/shared/ui/hint";
import { Notice } from "@/shared/ui/notice";
import { importFiles } from "../api";
import styles from "./import-form.module.css";

export function ImportForm() {
  const queryClient = useQueryClient();
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: importFiles,
    onSuccess: () => queryClient.invalidateQueries(),
  });

  return (
    <section className={styles.section} aria-labelledby="import-title" data-tour="import">
      <h2 id="import-title">
        <Hint text="Выберите оба файла. Можно загружать их повторно: данные обновятся, дублей не будет. Если в файле ошибка, всё останется как было.">
          Загрузка данных
        </Hint>
      </h2>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          mutate(new FormData(event.currentTarget));
        }}
      >
        <FileInput
          name="dialogs"
          label="Диалоги (dialogs.json)"
          hint="Файл с переписками. По нему приложение считает, сколько раз вы общались с игроком."
          accept=".json,application/json"
          required
          disabled={isPending}
        />
        <FileInput
          name="players"
          label="Игроки (players.csv)"
          hint="Файл с данными игроков: кто их менеджер, какой статус, сколько депозитов и выводов."
          accept=".csv,text/csv"
          required
          disabled={isPending}
        />
        <Button type="submit" variant="primary" className={styles.button} isLoading={isPending}>
          {isPending ? "Загружаем…" : "Загрузить"}
        </Button>
      </form>

      {data && (
        <Notice tone="neutral" role="status">
          <p>
            Загружено: игроков {data.players}, диалогов {data.dialogs}, сообщений {data.messages}. Новых диалогов:{" "}
            {data.newDialogs}, изменившихся: {data.changedDialogs}.
          </p>
        </Notice>
      )}
      <ErrorMessage error={error} details={error instanceof ApiError ? error.details : undefined} />
    </section>
  );
}
