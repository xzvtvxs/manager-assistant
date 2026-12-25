import { useState } from "react";
import { addReplies, refreshReplies } from "@/features/ai-text/api";
import { RefineReply } from "@/features/ai-text/components/refine-reply";
import { ReplyTranslation } from "@/features/ai-text/components/reply-translation";
import { useReplyTranslations, type TranslationState } from "@/features/ai-text/hooks";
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
  const savedText = ({ text, usedText }: ReplyView) => usedText ?? text;
  const currentText = (item: ReplyView) => drafts[draftKeyOf(dialogId, item.id)] ?? savedText(item);
  const translationOf = useReplyTranslations(replies.map(savedText), replies.map(currentText));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const reply =
    replies.find(({ id }) => id === selectedId) ?? replies.find(({ usedText }) => usedText !== null) ?? replies[0];

  const blocked = generationBlocked ?? (replies.length >= MAX_REPLIES ? `Больше ${MAX_REPLIES} вариантов добавить нельзя.` : null);
  const refreshButton = {
    variant: "primary" as const,
    "data-hint":
      "AI перечитает чат и предложит новые ответы вместо тех, что вы ещё не отправили.",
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
              isOutdated && "В чате или профиле есть изменения, поэтому AI сначала обновит разбор и план. Отметки о выполненных шагах придётся поставить заново.",
              hasDrafts && "Ваши правки в ответах, которые вы ещё не отправили, пропадут.",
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
          data-hint={blocked ?? "AI предложит ещё до трёх ответов, непохожих на эти. Нынешние останутся."}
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
        <Hint text="Готовые ответы на языке игрока. Выберите подходящий, поправьте, если нужно, и отправьте игроку сами.">
          Варианты ответа{replies.length > 0 && ` · ${replies.length}`}
        </Hint>
      </h2>
      {reply ? (
        <>
          <div className={styles.variants} role="group" aria-label="Выбор варианта">
            {replies.map((item) => {
              const { id, approach, usedText } = item;
              const current = currentText(item);
              const translation = translationOf(current)?.text;
              return (
                <div key={id} className={styles.variantRow}>
                  <Button
                    className={styles.variant}
                    data-hint="Показать этот ответ. Ваши правки в других ответах сохранятся."
                    aria-pressed={id === reply.id}
                    onClick={() => setSelectedId(id)}
                  >
                    <strong>{usedText === null ? approach : `${approach} ✓`}</strong>
                    <span className={styles.preview}>{current}</span>
                    {translation && <span className={styles.preview}>Перевод: {translation}</span>}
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
            translation={translationOf(currentText(reply))}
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
      "Отметить, что вы так ответили: текст появится в переписке, а контакт за неделю засчитается. Самому игроку ничего не придёт, отправьте ему текст в мессенджере.",
    disabled: disabled || !text.trim(),
    ...props,
  };
  if (notes.length === 0) return <Button {...button} onClick={onAdd} />;
  return (
    <ConfirmButton
      {...button}
      question="Добавить незаполненный ответ?"
      details={`Вы ещё не заполнили: ${notes.join(", ")}. Лучше вернуться и вписать точные данные вместо квадратных скобок.`}
      confirmText="Всё равно добавить"
      onConfirm={onAdd}
    />
  );
}

interface EditorProps {
  draftKey: string;
  reply: ReplyView;
  /** null — ответ уже на русском. */
  translation: TranslationState | null;
  generationBlocked: string | null;
  isBusy: boolean;
  /** Почему не удалось добавить ответ в чат. */
  error: Error | null;
  onAdd: (text: string) => void;
}

function ReplyEditor({ draftKey, reply, translation, generationBlocked, isBusy, error, onAdd }: EditorProps) {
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
          <Hint text="Для этого игрока есть ограничение, или он отказался от рассылок. Поэтому здесь проверенный готовый текст, а не ответ от AI: в нём нет бонусов и приглашений в игру.">
            <Badge>Готовый безопасный шаблон</Badge>
          </Hint>
        )}
        {reply.usedText !== null && (
          <Hint text="Вы уже добавили этот ответ в переписку, вместе со своими правками.">
            <Badge tone="success">Добавлен в чат</Badge>
          </Hint>
        )}
      </p>
      <Textarea
        aria-label="Текст ответа"
        data-hint="Текст можно менять. Правки не пропадут, даже если закрыть страницу, но видны они только в этом браузере."
        rows={6}
        maxLength={5000}
        value={text}
        disabled={isBusy}
        onChange={(event) => setReplyDraft(draftKey, event.target.value)}
      />
      <ReplyTranslation translation={translation} />
      {notes.length > 0 && (
        <Notice>
          <p>
            <Hint text="AI не знает этих данных и оставил для них место в квадратных скобках. Впишите их сами перед отправкой.">
              Перед отправкой заполните:
            </Hint>{" "}
            {notes.join(", ")}
          </p>
        </Notice>
      )}
      <div className={styles.actions}>
        <Button
          variant="primary"
          data-hint="Скопировать ответ, чтобы вставить его в мессенджер и отправить игроку."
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
            data-hint="Убрать ваши правки и вернуть исходный текст."
            disabled={isBusy}
            onClick={() => clearReplyDraft(draftKey)}
          >
            Сбросить правки
          </Button>
        )}
      </div>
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
