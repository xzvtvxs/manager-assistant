import { LevelBadge } from "@/features/signals/components/level-badge";
import type { AnalysisView } from "@/features/dialogs/types";
import type { ReplyStatus } from "@/shared/server/generated/prisma/enums";
import { Badge } from "@/shared/ui/badge";
import { SITUATION_TITLES } from "../criteria";
import styles from "./analysis-panel.module.css";
import { EvidenceLinks } from "./evidence-link";

const REPLY_STATUS_TITLES: Record<ReplyStatus, string> = {
  needs_reply: "Нужен ответ",
  needs_follow_up: "Нужно вернуться к игроку",
  no_action: "Действий не требуется",
};

interface Props {
  analysis: AnalysisView;
  messageOrder: string[];
  onOpenMessage: (messageId: string) => void;
}

export function AnalysisSummary({ analysis, messageOrder, onOpenMessage }: Props) {
  return (
    <>
      {analysis.replyStatus && (
        <p>
          <Badge>{REPLY_STATUS_TITLES[analysis.replyStatus]}</Badge>
        </p>
      )}
      <p>{analysis.summary}</p>
      {analysis.situations.length > 0 && (
        <ul className={styles.situations}>
          {analysis.situations.map(({ id, type, status, level, summary, messageIds }) => (
            <li key={id}>
              <span className={styles.row}>
                <strong>{SITUATION_TITLES[type]}</strong>
                {status === "open" ? <LevelBadge level={level} /> : <Badge tone="success">Решена</Badge>}
              </span>
              <p>{summary}</p>
              <EvidenceLinks messageIds={messageIds} order={messageOrder} onOpen={onOpenMessage} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
