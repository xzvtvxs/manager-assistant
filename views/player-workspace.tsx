import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AnalysisPanel } from "@/features/analysis/components/analysis-panel";
import { RESTRICTION_TITLES } from "@/features/analysis/criteria";
import { playerQuery } from "@/features/dialogs/api";
import { Conversation } from "@/features/dialogs/components/conversation";
import { messageElementId } from "@/features/dialogs/components/message-item";
import { PlayerProfile } from "@/features/dialogs/components/player-details";
import type { PlayerDetails } from "@/features/dialogs/types";
import { ActionPlan } from "@/features/work/components/action-plan";
import { HandoffList } from "@/features/work/components/handoff-list";
import { ReplyOptions } from "@/features/work/components/reply-options";
import { SignalList } from "@/features/work/components/signal-list";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Select } from "@/shared/ui/select";
import styles from "./workspace.module.css";

/** Переписка и ассистент по выбранному игроку. */
export function PlayerWorkspace({ playerId }: { playerId: string }) {
  const { data, error, isPending, refetch } = useQuery(playerQuery(playerId));

  if (isPending) {
    return (
      <p className={styles.placeholder} role="status">
        Загружаем игрока {playerId}…
      </p>
    );
  }
  if (!data) {
    return (
      <div className={styles.placeholder}>
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      </div>
    );
  }
  return (
    <>
      {error && (
        <div className={styles.banner}>
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        </div>
      )}
      <PlayerPanels player={data} />
    </>
  );
}

function PlayerPanels({ player }: { player: PlayerDetails }) {
  const { profile, restrictions, signals, handoffs, dialogs } = player;
  const [dialogId, setDialogId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const dialog = dialogs.find(({ id }) => id === dialogId) ?? dialogs[0];

  const openMessage = (messageId: string) => {
    setHighlightedId(messageId);
    const element = document.getElementById(messageElementId(messageId));
    element?.scrollIntoView({ block: "center" });
    element?.focus({ preventScroll: true });
  };

  return (
    <>
      <section className={styles.panel} aria-labelledby="player-title">
        <header className={styles.panelHeader}>
          <h2 id="player-title">{profile.id}</h2>
          {dialogs.length > 1 ? (
            <Select label="Диалог" value={dialog.id} onChange={(event) => setDialogId(event.target.value)}>
              {dialogs.map(({ id, channel }) => (
                <option key={id} value={id}>
                  {id} · {channel}
                </option>
              ))}
            </Select>
          ) : (
            dialog && (
              <span className={styles.muted}>
                {dialog.id} · {dialog.channel}
              </span>
            )
          )}
        </header>
        <PlayerProfile profile={profile} defaultOpen={!dialog} />
        {dialog ? (
          <Conversation dialog={dialog} highlightedId={highlightedId} />
        ) : (
          <EmptyState title="Переписки нет">
            <p>Ориентируйтесь на профиль и его сигналы.</p>
          </EmptyState>
        )}
      </section>

      <aside className={styles.panel} aria-label="Ассистент">
        <div className={styles.assistant}>
          {restrictions.length > 0 && (
            <div className={styles.restriction} role="note">
              <strong>Не предлагать бонусы, депозиты и возврат в игру</strong>
              <p>Причина: {restrictions.map((reason) => RESTRICTION_TITLES[reason]).join(", ")}.</p>
            </div>
          )}
          {dialog && <AnalysisPanel key={dialog.id} dialog={dialog} onOpenMessage={openMessage} />}
          {dialog?.analysis?.adviceHidden && (
            <p className={styles.restriction} role="note">
              Ответы и план скрыты: этот анализ не учитывает действующее ограничение.
              {dialog.analysisState !== "completed" && " Повторите анализ."}
            </p>
          )}
          {dialog?.analysis && !dialog.analysis.adviceHidden && (
            <>
              <ReplyOptions
                key={`replies-${dialog.id}`}
                playerId={profile.id}
                dialogId={dialog.id}
                replies={dialog.analysis.replies}
              />
              <ActionPlan playerId={profile.id} steps={dialog.analysis.steps} handoffs={handoffs} />
            </>
          )}
          <SignalList playerId={profile.id} signals={signals} />
          <HandoffList playerId={profile.id} handoffs={handoffs} />
        </div>
      </aside>
    </>
  );
}
