import { Fragment, useRef, useState } from "react";
import { AnalysisPanel } from "@/features/analysis/components/analysis-panel";
import { RESTRICTION_TITLES } from "@/features/analysis/criteria";
import { RESTRICTION_HINTS } from "@/features/analysis/hints";
import type { DialogView, PlayerDetails } from "@/features/dialogs/types";
import { HistoryList } from "@/features/history/components/history-list";
import { PlayerNotes } from "@/features/notes/components/player-notes";
import { PlayerReminders } from "@/features/reminders/components/player-reminders";
import { NoteReviewList } from "@/features/review/components/note-review-list";
import { ActionPlan } from "@/features/work/components/action-plan";
import { HandoffList } from "@/features/work/components/handoff-list";
import { ReplyOptions } from "@/features/work/components/reply-options";
import { SignalList } from "@/features/work/components/signal-list";
import { useUiStore, type Role } from "@/shared/store/ui-store";
import { Hint } from "@/shared/ui/hint";
import { Notice } from "@/shared/ui/notice";
import { Tabs, type Tab } from "@/shared/ui/tabs";
import styles from "./workspace.module.css";

type SectionId = "analysis" | "notes" | "reply" | "plan" | "handoffs" | "memo" | "history";

interface Props {
  player: PlayerDetails;
  /** Открытый диалог. undefined — у игрока нет переписки. */
  dialog: DialogView | undefined;
  role: Role;
  onOpenMessage: (messageId: string) => void;
}

/** Правая панель: каждая вкладка отвечает на один вопрос, число на ней — сколько дел ещё открыто. */
export function AssistantPanel({ player, dialog, role, onOpenMessage }: Props) {
  const [selectedId, setSelectedId] = useState<SectionId | null>(null);
  const panel = useRef<HTMLElement>(null);
  const { restrictions } = player;
  const manager = useUiStore((state) => state.manager);
  const author = role === "lead" ? "Тимлид" : manager;
  const sections = getSections({ player, dialog, role, author, onOpenMessage });
  // Набор вкладок зависит от роли и диалога: выбранной может уже не быть.
  const active = sections.find(({ id }) => id === selectedId) ?? sections[0];

  return (
    <aside ref={panel} className={styles.panel} aria-label="Ассистент">
      <Tabs
        label="Разделы ассистента"
        tabs={sections}
        activeId={active.id}
        onChange={(id) => {
          setSelectedId(id);
          panel.current?.scrollTo({ top: 0 });
        }}
        header={
          restrictions.length > 0 && (
            <Notice tone="critical" className={styles.restrictionBar} role="note">
              <strong>
                <Hint text="Действует режим ограничения: такие предложения могут навредить игроку. Вместо текстов AI показываются готовые безопасные шаблоны.">
                  Не предлагать бонусы, депозиты и возврат в игру
                </Hint>
              </strong>
              <p>
                Причина:{" "}
                {restrictions.map((reason, index) => (
                  <Fragment key={reason}>
                    {index > 0 && ", "}
                    <Hint text={RESTRICTION_HINTS[reason]}>{RESTRICTION_TITLES[reason]}</Hint>
                  </Fragment>
                ))}
                .
              </p>
            </Notice>
          )
        }
      />
    </aside>
  );
}

function getSections({ player, dialog, role, author, onOpenMessage }: Props & { author: string | null }): Tab<SectionId>[] {
  const { profile, signals, handoffs, reminders, playerNotes, asOf } = player;
  const analysis = dialog?.analysis;
  const openSignals = signals.filter(({ status }) => status === "todo").length;
  const sections: Tab<SectionId>[] = [];

  if (dialog) {
    sections.push({
      id: "analysis",
      title: "Разбор",
      hint: "Что происходит в переписке: краткий итог и ситуации, которые нашёл AI.",
      content: <AnalysisPanel key={dialog.id} dialog={dialog} onOpenMessage={onOpenMessage} />,
    });
  }

  if (dialog && analysis && role === "lead") {
    sections.push({
      id: "notes",
      title: "Качество",
      hint: "Оценка ответов менеджера. Число — сколько замечаний ещё ждут вашего решения.",
      openCount: analysis.notes.filter(({ review }) => !review).length,
      content: (
        <NoteReviewList
          playerId={profile.id}
          notes={analysis.notes}
          messageOrder={dialog.messages.map(({ id }) => id)}
          onOpenMessage={onOpenMessage}
        />
      ),
    });
  }

  const signalList = <SignalList playerId={profile.id} signals={signals} />;
  if (dialog && analysis && role === "manager") {
    const { adviceHidden, replies, replyStatus, steps } = analysis;
    const isOptedOut = player.dialogs.some(({ analysis }) => analysis?.situations.some(({ type }) => type === "opt_out"));
    const generationBlocked =
      player.restrictions.length > 0 || isOptedOut
        ? "Для этого игрока доступны только готовые безопасные тексты: действует ограничение или отказ от рассылок."
        : dialog.analysisState !== "completed"
          ? "Перегенерация и новые подходы станут доступны, когда варианты будут обновлены."
          : null;
    const hiddenNote = (
      <Notice tone="critical" role="note">
        <p>
          Ответы и план скрыты: этот анализ не учитывает действующее ограничение.
          {dialog.analysisState !== "completed" && " Повторите анализ на вкладке «Разбор»."}
        </p>
      </Notice>
    );
    const awaitsReply =
      !adviceHidden &&
      replies.length > 0 &&
      replyStatus !== "no_action" &&
      replies.every(({ usedText }) => usedText === null);
    const openSteps = adviceHidden ? 0 : steps.filter(({ status }) => status === "todo").length;

    sections.push(
      {
        id: "reply",
        title: "Ответ",
        hint: "Готовые варианты сообщения игроку. Число 1 — ни один вариант ещё не добавлен в чат.",
        openCount: awaitsReply ? 1 : 0,
        content: (
          <>
            {adviceHidden && hiddenNote}
            <ReplyOptions
              key={dialog.id}
              playerId={profile.id}
              dialogId={dialog.id}
              replies={replies}
              isOutdated={dialog.analysisState !== "completed"}
              isAnalyzing={dialog.analysisState === "running"}
              generationBlocked={generationBlocked}
            />
          </>
        ),
      },
      {
        id: "plan",
        title: "План",
        hint: "Что сделать по игроку. Число — сколько шагов и сигналов ещё не закрыто.",
        openCount: openSteps + openSignals,
        content: (
          <>
            {adviceHidden ? hiddenNote : <ActionPlan playerId={profile.id} steps={steps} handoffs={handoffs} asOf={asOf} />}
            {signalList}
          </>
        ),
      },
    );
  } else if (signals.length > 0) {
    sections.push({
      id: "plan",
      title: "Сигналы",
      hint: "Необычное в цифрах профиля. Число — сколько сигналов ещё не проверено.",
      openCount: openSignals,
      content: signalList,
    });
  }

  sections.push({
    id: "handoffs",
    title: "Передачи",
    hint: "Вопросы, переданные другим отделам. Число — сколько ещё не решено.",
    openCount: handoffs.filter(({ status }) => status !== "resolved").length,
    content: <HandoffList playerId={profile.id} handoffs={handoffs} asOf={asOf} />,
  });
  sections.push(
    {
      id: "memo",
      title: "Заметки",
      hint: "Напоминания и заметки об игроке. Число — сколько напоминаний уже пора выполнить.",
      openCount: reminders.filter(({ dueDate }) => asOf !== null && dueDate <= asOf).length,
      content: (
        <>
          {asOf && <PlayerReminders playerId={profile.id} reminders={reminders} asOf={asOf} />}
          <PlayerNotes playerId={profile.id} notes={playerNotes} author={author} />
        </>
      ),
    },
    {
      id: "history",
      title: "История",
      hint: "Что уже делали по этому игроку, включая прежние анализы.",
      content: <HistoryList playerId={profile.id} />,
    },
  );
  return sections;
}
