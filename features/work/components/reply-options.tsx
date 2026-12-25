import { useState } from "react";
import { RefineReply } from "@/features/ai-text/components/refine-reply";
import { ReplyTranslation } from "@/features/ai-text/components/reply-translation";
import type { ReplyView } from "@/features/dialogs/types";
import { useUiStore } from "@/shared/store/ui-store";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Notice } from "@/shared/ui/notice";
import { SegmentedControl } from "@/shared/ui/segmented-control";
import { Textarea } from "@/shared/ui/textarea";
import { copyText } from "@/shared/ui/toast";
import { markReplyUsed } from "../api";
import { useWorkMutation } from "../hooks/use-work-mutation";
import styles from "./work.module.css";

interface Props {
  playerId: string;
  dialogId: string;
  replies: ReplyView[];
}

export function ReplyOptions({ playerId, dialogId, replies }: Props) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const reply =
    replies.find(({ id }) => id === selectedId) ?? replies.find(({ usedText }) => usedText !== null) ?? replies[0];

  return (
    <section className={styles.section} aria-labelledby="replies-title">
      <h2 id="replies-title">
        <Hint text="Готовые тексты для игрока на его языке. Выберите подход, поправьте текст и отправьте сами.">
          Варианты ответа
        </Hint>
      </h2>
      {reply ? (
        <>
          <SegmentedControl
            label="Подход"
            isVertical
            options={replies.map(({ id, approach, usedText }) => ({
              value: id,
              label: usedText === null ? approach : `${approach} ✓`,
              hint: `Показать текст с этим подходом.${usedText !== null ? " Галочка — этот вариант уже отмечен отправленным." : ""}`,
            }))}
            selected={[reply.id]}
            onToggle={setSelectedId}
          />
          <ReplyEditor key={reply.id} playerId={playerId} draftKey={`${dialogId}:${reply.id}`} reply={reply} />
        </>
      ) : (
        <p className={styles.hint}>Для этого диалога сообщение игроку не предлагается.</p>
      )}
    </section>
  );
}

function ReplyEditor({ playerId, draftKey, reply }: { playerId: string; draftKey: string; reply: ReplyView }) {
  const draft = useUiStore((state) => state.replyDrafts[draftKey]);
  const setReplyDraft = useUiStore((state) => state.setReplyDraft);
  const clearReplyDraft = useUiStore((state) => state.clearReplyDraft);
  const { mutate, error, isPending } = useWorkMutation(playerId, markReplyUsed, "Ответ отмечен отправленным");

  const saved = reply.usedText ?? reply.text;
  const text = draft ?? saved;
  const notes = text.match(/\[[^\]]+\]/g);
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
          <Hint text="Вы отметили, что отправили этот ответ. Сохранён текст с вашими правками.">
            <Badge tone="success">Отправлен</Badge>
          </Hint>
        )}
      </p>
      <Textarea
        aria-label="Текст ответа"
        data-hint="Текст можно править. Правки сохраняются в этом браузере, пока вы не отметите ответ отправленным или не сбросите их."
        rows={6}
        maxLength={5000}
        value={text}
        disabled={isPending}
        onChange={(event) => setReplyDraft(draftKey, event.target.value)}
      />
      {notes && (
        <Notice>
          <p>
            <Hint text="В квадратных скобках — то, чего AI не знает. Замените их в тексте на точные данные.">
              Перед отправкой заполните:
            </Hint>{" "}
            {[...new Set(notes)].join(", ")}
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
        <Button
          data-hint="Нажмите после отправки игроку. Ответ появится в переписке, шаг «ответить» закроется, контакт за неделю засчитается."
          disabled={isPending || isSaved || !text.trim()}
          onClick={() => mutate({ id: reply.id, text }, { onSuccess: () => clearReplyDraft(draftKey) })}
        >
          Отметить отправленным
        </Button>
        {draft !== undefined && draft !== saved && (
          <Button
            data-hint="Вернуть текст, который был до ваших правок."
            disabled={isPending}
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
          disabled={isPending}
          onRefined={(refined) => setReplyDraft(draftKey, refined)}
        />
      )}
      <p className={styles.hint}>Приложение ничего не отправляет: вставьте текст в свой мессенджер.</p>
      <ErrorMessage error={error} />
    </div>
  );
}
