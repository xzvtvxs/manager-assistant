import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PlayerName } from "@/features/aliases/components/player-name";
import { RenamePlayer } from "@/features/aliases/components/rename-player";
import { ContactWindow } from "@/features/contacts/components/contact-window";
import { playerQuery } from "@/features/dialogs/api";
import { Conversation } from "@/features/dialogs/components/conversation";
import conversationStyles from "@/features/dialogs/components/conversation.module.css";
import { messageElementId } from "@/features/dialogs/components/message-item";
import { PlayerProfile } from "@/features/dialogs/components/player-details";
import type { PlayerDetails } from "@/features/dialogs/types";
import { AddMessage } from "@/features/messages/components/add-message";
import { cn } from "@/shared/lib/cn";
import { useUiStore, type Role } from "@/shared/store/ui-store";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Hint } from "@/shared/ui/hint";
import { Loader } from "@/shared/ui/loader";
import { Notice } from "@/shared/ui/notice";
import { Select } from "@/shared/ui/select";
import { AssistantPanel } from "./assistant-panel";
import { PanelResizer } from "./panel-resizer";
import styles from "./workspace.module.css";

/** Переписка и ассистент по выбранному игроку. */
export function PlayerWorkspace({ playerId, role }: { playerId: string; role: Role }) {
  const { data, error, isPending, refetch } = useQuery(playerQuery(playerId));

  if (isPending) {
    return (
      <Loader className={styles.placeholder}>
        Загружаем игрока <PlayerName playerId={playerId} />…
      </Loader>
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
      <PlayerPanels player={data} role={role} />
    </>
  );
}

function PlayerPanels({ player, role }: { player: PlayerDetails; role: Role }) {
  const { profile, dialogs, contactWeek, contacts, playerNotes } = player;
  const manager = useUiStore((state) => state.manager);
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
      <section className={cn(styles.panel, styles.chat)} aria-labelledby="player-title" data-tour="chat">
        <header className={styles.panelHeader}>
          <RenamePlayer playerId={profile.id} titleId="player-title" />
          {dialogs.length > 1 ? (
            <Select
              label="Диалог"
              hint="У игрока несколько переписок. Выберите нужную: советы AI покажем именно для неё."
              options={dialogs.map(({ id, channel }) => ({ value: id, label: `${id} · ${channel}` }))}
              value={dialog.id}
              onChange={setDialogId}
            />
          ) : (
            dialog && (
              <span className={styles.muted}>
                <Hint text="Номер переписки и мессенджер или почта, где вы общаетесь.">
                  {dialog.id} · {dialog.channel}
                </Hint>
              </span>
            )
          )}
        </header>
        <PlayerProfile profile={profile} defaultOpen={!dialog} />
        {contactWeek && <ContactWindow week={contactWeek} allContacts={contacts} />}
        {playerNotes.length > 0 && (
          <Notice className={conversationStyles.pinned}>
            <p>
              <strong>Заметка{playerNotes.length > 1 && ` (ещё ${playerNotes.length - 1})`}:</strong> {playerNotes[0].text}
            </p>
          </Notice>
        )}
        {dialog ? (
          <Conversation playerId={profile.id} dialog={dialog} highlightedId={highlightedId} />
        ) : (
          <EmptyState title="Переписки нет">
            <p>Ориентируйтесь на профиль и его сигналы.</p>
          </EmptyState>
        )}
        {role === "manager" && (
          <AddMessage
            playerId={profile.id}
            dialogId={dialog?.id}
            manager={dialog?.manager ?? manager ?? profile.manager}
          />
        )}
      </section>

      <PanelResizer panel="assistant" />
      <AssistantPanel player={player} dialog={dialog} role={role} onOpenMessage={openMessage} />
    </>
  );
}
