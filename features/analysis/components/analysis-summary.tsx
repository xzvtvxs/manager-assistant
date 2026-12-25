import { LevelBadge } from "@/features/signals/components/level-badge";
import { LEVEL_HINTS } from "@/features/signals/hints";
import type { AnalysisView } from "@/features/dialogs/types";
import { Badge } from "@/shared/ui/badge";
import { Hint } from "@/shared/ui/hint";
import { REPLY_STATUS_TITLES, SITUATION_TITLES } from "../criteria";
import { REPLY_STATUS_HINTS, situationHint } from "../hints";
import styles from "./analysis-panel.module.css";
import { EvidenceLinks } from "./evidence-link";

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
          <Hint text={REPLY_STATUS_HINTS[analysis.replyStatus]}>
            <Badge>{REPLY_STATUS_TITLES[analysis.replyStatus]}</Badge>
          </Hint>
        </p>
      )}
      <h2>
        <Hint text="О чём переписка, в двух словах. Это написал AI, поэтому важные детали проверьте в сообщениях.">Кратко</Hint>
      </h2>
      <p>{analysis.summary}</p>
      {analysis.situations.length > 0 && (
        <h2>
          <Hint text="Что волнует игрока и насколько это срочно. Рядом — номера сообщений, по которым AI это понял.">
            Ситуации · {analysis.situations.length}
          </Hint>
        </h2>
      )}
      {analysis.situations.length > 0 && (
        <ul className={styles.situations}>
          {analysis.situations.map(({ id, type, status, level, summary, messageIds }) => (
            <li key={id}>
              <span className={styles.row}>
                <strong>
                  <Hint text={situationHint(type)}>{SITUATION_TITLES[type]}</Hint>
                </strong>
                {status === "open" ? (
                  <Hint text={LEVEL_HINTS[level]}>
                    <LevelBadge level={level} />
                  </Hint>
                ) : (
                  <Hint text="Судя по переписке, этот вопрос уже решён. Делать ничего не нужно.">
                    <Badge tone="success">Решена</Badge>
                  </Hint>
                )}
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
