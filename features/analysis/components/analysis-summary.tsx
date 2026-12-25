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
        <Hint text="Пересказ переписки, который составил AI. Детали сверяйте с сообщениями.">Кратко</Hint>
      </h2>
      <p>{analysis.summary}</p>
      {analysis.situations.length > 0 && (
        <h2>
          <Hint text="Темы, которые AI нашёл в переписке. У каждой есть срочность и ссылки на сообщения, на которых основан вывод.">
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
                  <Hint text="По переписке видно, что вопрос уже закрыт.">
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
