import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import styles from "@/features/work/components/work.module.css";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Input } from "@/shared/ui/input";
import { aliasesQuery, updateAlias, useAliases } from "../api";
import { ALIAS_MAX_LENGTH } from "../schemas";
import { PlayerName } from "./player-name";

/** Заголовок карточки игрока с переименованием. */
export function RenamePlayer({ playerId, titleId }: { playerId: string; titleId: string }) {
  const queryClient = useQueryClient();
  const alias = useAliases()[playerId] ?? "";
  const [draft, setDraft] = useState<string | null>(null);
  const { mutate, error, isPending, reset } = useMutation({
    mutationFn: updateAlias,
    onSettled: () => queryClient.invalidateQueries({ queryKey: aliasesQuery.queryKey }),
  });
  const save = (value: string) => mutate({ playerId, alias: value.trim() || null }, { onSuccess: () => setDraft(null) });
  const cancel = () => {
    reset();
    setDraft(null);
  };

  return (
    <div className={styles.editor}>
      <div className={styles.actions} style={{ alignItems: "center" }}>
        <h2 id={titleId}>
          <PlayerName playerId={playerId} />
        </h2>
        {draft === null && (
          <Button
            data-hint="Дайте игроку имя, по которому его легко узнать. Его увидят все менеджеры, а сам игрок — нет. ID останется рядом в скобках."
            onClick={() => setDraft(alias)}
          >
            Переименовать
          </Button>
        )}
      </div>
      {draft !== null && (
        <form
          className={styles.actions}
          onSubmit={(event) => {
            event.preventDefault();
            save(draft);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") cancel();
          }}
        >
          <Input
            className={styles.grow}
            aria-label={`Псевдоним для ${playerId}`}
            placeholder="Псевдоним"
            maxLength={ALIAS_MAX_LENGTH}
            autoFocus
            value={draft}
            disabled={isPending}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Button type="submit" variant="primary" disabled={isPending || draft.trim() === alias}>
            Сохранить
          </Button>
          {alias && (
            <Button data-hint="Удалить имя, которое вы дали игроку. Останется только ID." disabled={isPending} onClick={() => save("")}>
              Убрать
            </Button>
          )}
          <Button disabled={isPending} onClick={cancel}>
            Отменить
          </Button>
        </form>
      )}
      <ErrorMessage error={error} />
    </div>
  );
}
