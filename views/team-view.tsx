import { useQuery } from "@tanstack/react-query";
import { teamQuery } from "@/features/review/api";
import { TeamHandoffs, TeamNotes } from "@/features/review/components/team-lists";
import { TeamTable } from "@/features/review/components/team-table";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Loader } from "@/shared/ui/loader";
import styles from "./workspace.module.css";

interface Props {
  /** null — вся команда. */
  manager: string | null;
  onSelectManager: (manager: string | null) => void;
  onOpenPlayer: (playerId: string) => void;
}

/** Обзор команды: виден тимлиду, пока не выбран игрок. */
export function TeamView({ manager, onSelectManager, onOpenPlayer }: Props) {
  const { data, error, isPending, refetch } = useQuery(teamQuery);
  const own = <Row extends { manager: string | null }>(rows: Row[]) =>
    manager ? rows.filter((row) => row.manager === manager) : rows;

  return (
    <div className={styles.team}>
      {isPending && <Loader>Загружаем обзор команды…</Loader>}
      <ErrorMessage error={error} onRetry={() => void refetch()} />
      {data && data.managers.length > 0 && (
        <>
          <TeamTable managers={data.managers} selected={manager} onSelect={onSelectManager} />
          <TeamHandoffs handoffs={own(data.handoffs)} onOpen={onOpenPlayer} />
          <TeamNotes notes={own(data.notes)} onOpen={onOpenPlayer} />
        </>
      )}
    </div>
  );
}
