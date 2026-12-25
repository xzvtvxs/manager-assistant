import { useState } from "react";
import { addReplies, refreshReplies } from "@/features/ai-text/api";
import { RefineReply } from "@/features/ai-text/components/refine-reply";
import { ReplyTranslation } from "@/features/ai-text/components/reply-translation";
import { MAX_REPLIES, type RefreshResult } from "@/features/ai-text/schemas";
import type { ReplyView } from "@/features/dialogs/types";
import { useUiStore } from "@/shared/store/ui-store";
import { Badge } from "@/shared/ui/badge";
import { Button, type ButtonProps } from "@/shared/ui/button";
import { ConfirmButton } from "@/shared/ui/confirm-button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Notice } from "@/shared/ui/notice";
import { Textarea } from "@/shared/ui/textarea";
import { copyText, showToast } from "@/shared/ui/toast";
import { markReplyUsed } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import styles from "./work.module.css";

const REFRESH_RESULTS: Record<RefreshResult["result"], string> = {
  replaced: "Варианты ответа обновлены",
  analyzed: "Разбор, варианты ответа и план обновлены",
  unchanged: "Готовые тексты уже соответствуют последнему разбору",
};

interface Props {
  playerId: string;
  dialogId: string;
  replies: ReplyView[];
  /** Разбор не учитывает последние данные: обновление вариантов сначала повторит его. */
  isOutdated: boolean;
  /** Анализ этого диалога уже идёт. */
  isAnalyzing: boolean;
  /** Почему AI сейчас не может писать новые тексты. null — может. */
  generationBlocked: string | null;
}

export function ReplyOptions({ playerId, dialogId, replies, isOutdated, isAnalyzing, generationBlocked }: Props) {
  const drafts = useUiStore((state) => state.replyDrafts);
  const clearReplyDraft = useUiStore((state) => state.clearReplyDraft);
  const more = useWorkMutation(playerId, addReplies, "Новые варианты добавлены");
  const refresh = useWorkMutation(playerId, async (id: string) => {
    const result = await refreshReplies(id);
    // Правки заменённых вариантов больше не к чему относить.
    if (result !== "unchanged") replies.forEach((reply) => clearReplyDraft(draftKeyOf(id, reply.id)));
    showToast(REFRESH_RESULTS[result]);
  });
  const add = useWorkMutation(playerId, markReplyUsed, "Ответ добавлен в чат");
  const addToChat = (id: number, text: string) => {
    setSelectedId(id);
    add.mutate({ id, text }, { onSuccess: () => clearReplyDraft(draftKeyOf(dialogId, id)) });
  };
  const isBusy = more.isPending || refresh.isPending || add.isPending || isAnalyzing;
  const hasDrafts = replies.some(({ id }) => drafts[draftKeyOf(dialogId, id)] !== undefined);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const reply =
    replies.find(({ id }) => id === selectedId) ?? replies.find(({ usedText }) => usedText !== null) ?? replies[0];

  const blocked = generationBlocked ?? (replies.length >= MAX_REPLIES ? `Больше ${MAX_REPLIES} вариантов добавить нельзя.` : null);
  const refreshButton = {
    variant: "primary" as const,
    "data-hint":
      "AI учтёт последний разбор и все сообщения чата и заменит неотправленные варианты новыми. Если после разбора что-то изменилось, сначала обновится разбор.",
    isLoading: refresh.isPending || isAnalyzing,
    disabled: isBusy,
    children: refresh.isPending || isAnalyzing ? "Обновляем…" : "Обновить варианты",
  };
  const moreButton = (
    <>
      {isOutdated && !isAnalyzing && (
        <Notice role="status">
          <p>После разбора в чате или профиле появились изменения. Обновите варианты, чтобы их учесть.</p>
        </Notice>
      )}
      <div className={styles.actions}>
        {isOutdated || hasDrafts ? (
          <ConfirmButton
            {...refreshButton}
            question="Обновить варианты ответа?"
            details={[
              isOutdated && "Сначала обновится разбор, вместе с ним заменится план, отметки в нём не переносятся.",
              hasDrafts && "Ваши правки в неотправленных вариантах пропадут.",
            ]
              .filter(Boolean)
              .join(" ")}
            confirmText="Обновить"
            onConfirm={() => refresh.mutate(dialogId)}
          />
        ) : (
          <Button {...refreshButton} onClick={() => refresh.mutate(dialogId)} />
        )}
        <Button
          data-hint={blocked ?? "AI предложит до трёх вариантов с другим подходом. Нынешние останутся."}
          isLoading={more.isPending}
          disabled={blocked !== null || isBusy}
          onClick={() => more.mutate(dialogId, { onSuccess: ([firstId]) => setSelectedId(firstId) })}
        >
          {more.isPending ? "Придумываем…" : replies.length > 0 ? "Ещё варианты" : "Предложить варианты"}
        </Button>
      </div>
      {generationBlocked && <p className={styles.hint}>{generationBlocked}</p>}
      <ErrorMessage error={refresh.error ?? more.error} />
    </>
  );

  return (
    <section className={styles.section} aria-labelledby="replies-title">
      <h2 id="replies-title">
        <Hint text="Готовые тексты для игрока на его языке. Выберите вариант, поправьте текст и отправьте сами.">
          Варианты ответа{replies.length > 0 && ` · ${replies.length}`}
        </Hint>
      </h2>
      {reply ? (
        <>
          <div className={styles.variants} role="group" aria-label="Выбор варианта">
            {replies.map(({ id, approach, text, usedText }) => {
              const current = drafts[draftKeyOf(dialogId, id)] ?? usedText ?? text;
              return (
                <div key={id} className={styles.variantRow}>
                  <Button
                    className={styles.variant}
                    data-hint="Открыть этот вариант ниже. Правки в других вариантах сохранятся."
                    aria-pressed={id === reply.id}
                    onClick={() => setSelectedId(id)}
                  >
                    <strong>{usedText === null ? approach : `${approach} ✓`}</strong>
                    <span className={styles.preview}>{current}</span>
                  </Button>
                  {usedText === null && (
                    <AddToChatButton
                      aria-label={`Добавить в чат: ${approach}`}
                      text={current}
                      isLoading={add.isPending && add.variables.id === id}
                      disabled={isBusy}
                      onAdd={() => addToChat(id, current)}
                    >
                      В чат
                    </AddToChatButton>
                  )}
                </div>
              );
            })}
          </div>
          {moreButton}
          <ReplyEditor
            key={reply.id}
            draftKey={draftKeyOf(dialogId, reply.id)}
            reply={reply}
            generationBlocked={generationBlocked}
            isBusy={isBusy}
            error={add.error}
            onAdd={(text) => addToChat(reply.id, text)}
          />
        </>
      ) : (
        <>
          <p className={styles.hint}>AI не предложил сообщение для этого диалога.</p>
          {moreButton}
        </>
      )}
    </section>
  );
}

const draftKeyOf = (dialogId: string, replyId: number) => `${dialogId}:${replyId}`;

/** Заметки в квадратных скобках: то, что менеджер должен заполнить сам. */
const unfilledNotes = (text: string) => [...new Set(text.match(/\[[^\]]+\]/g))];

interface AddToChatProps extends Omit<ButtonProps, "onClick"> {
  text: string;
  onAdd: () => void;
}

/** Ставит ответ в переписку. Если в тексте остались незаполненные места, сначала спрашивает. */
function AddToChatButton({ text, onAdd, disabled, ...props }: AddToChatProps) {
  const notes = unfilledNotes(text);
  const button = {
    "data-hint":
      "Ответ сразу появится в переписке, шаг «ответить» закроется, контакт за неделю засчитается. Самому игроку сообщение не отправляется.",
    disabled: disabled || !text.trim(),
    ...props,
  };
  if (notes.length === 0) return <Button {...button} onClick={onAdd} />;
  return (
    <ConfirmButton
      {...button}
      question="Добавить незаполненный ответ?"
      details={`В тексте остались места для точных данных: ${notes.join(", ")}.`}
      confirmText="Всё равно добавить"
      onConfirm={onAdd}
    />
  );
}

interface EditorProps {
  draftKey: string;
  reply: ReplyView;
  generationBlocked: string | null;
  isBusy: boolean;
  /** Почему не удалось добавить ответ в чат. */
  error: Error | null;
  onAdd: (text: string) => void;
}

function ReplyEditor({ draftKey, reply, generationBlocked, isBusy, error, onAdd }: EditorProps) {
  const draft = useUiStore((state) => state.replyDrafts[draftKey]);
  const setReplyDraft = useUiStore((state) => state.setReplyDraft);
  const clearReplyDraft = useUiStore((state) => state.clearReplyDraft);

  const saved = reply.usedText ?? reply.text;
  const text = draft ?? saved;
  const notes = unfilledNotes(text);
  const isSaved = reply.usedText !== null && text.trim() === reply.usedText;

  return (
    <div className={styles.editor}>
      <p className={styles.badges}>
        {reply.isSafeTemplate && (
          <Hint text="Текст написан заранее, а не AI: игрок под ограничением или отказался от рассылок, поэтому рискованных предложений здесь нет.">
            <Badge>Готовый безопасный шаблон</Badge>
          </Hint>
        )}
        {reply.usedText !== null && (
          <Hint text="Этот ответ уже есть в переписке. Сохранён текст с вашими правками.">
            <Badge tone="success">Добавлен в чат</Badge>
          </Hint>
        )}
      </p>
      <Textarea
        aria-label="Текст ответа"
        data-hint="Текст можно править. Правки сохраняются в этом браузере, пока вы не добавите ответ в чат или не сбросите их."
        rows={6}
        maxLength={5000}
        value={text}
        disabled={isBusy}
        onChange={(event) => setReplyDraft(draftKey, event.target.value)}
      />
      {notes.length > 0 && (
        <Notice>
          <p>
            <Hint text="В квадратных скобках — то, чего AI не знает. Замените их в тексте на точные данные.">
              Перед отправкой заполните:
            </Hint>{" "}
            {notes.join(", ")}
          </p>
        </Notice>
      )}
      <div className={styles.actions}>
        <Button
          variant="primary"
          data-hint="Скопировать текст, чтобы вставить его в мессенджер. Игроку ничего не отправляется."
          disabled={!text.trim()}
          onClick={() => void copyText(text)}
        >
          Скопировать
        </Button>
        <AddToChatButton text={text} disabled={isBusy || isSaved} onAdd={() => onAdd(text)}>
          {reply.usedText !== null && !isSaved ? "Обновить в чате" : "Добавить в чат"}
        </AddToChatButton>
        {draft !== undefined && draft !== saved && (
          <Button
            data-hint="Вернуть текст, который был до ваших правок."
            disabled={isBusy}
            onClick={() => clearReplyDraft(draftKey)}
          >
            Сбросить правки
          </Button>
        )}
      </div>
      <ReplyTranslation text={text} />
      {!reply.isSafeTemplate && (
        <RefineReply
          replyId={reply.id}
          text={text}
          disabled={isBusy}
          regenerateBlocked={generationBlocked}
          onRefined={(refined) => setReplyDraft(draftKey, refined)}
        />
      )}
      <p className={styles.hint}>Игроку приложение ничего не отправляет: скопируйте текст и вставьте в свой мессенджер.</p>
      <ErrorMessage error={error} />
    </div>
  );
}
