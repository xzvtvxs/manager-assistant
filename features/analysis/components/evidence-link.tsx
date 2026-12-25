import { Button } from "@/shared/ui/button";
import { Hint } from "@/shared/ui/hint";
import styles from "./analysis-panel.module.css";

interface Props {
  messageIds: string[];
  /** ID сообщений в порядке показа: номер в ссылке совпадает с номером в переписке. */
  order: string[];
  onOpen: (messageId: string) => void;
}

export function EvidenceLinks({ messageIds, order, onOpen }: Props) {
  const items = messageIds
    .map((id) => ({ id, number: order.indexOf(id) + 1 }))
    .filter(({ number }) => number > 0)
    .sort((a, b) => a.number - b.number);

  return (
    <span className={styles.evidence}>
      <Hint text="Из этих сообщений AI сделал вывод. Нажмите на номер, чтобы увидеть сообщение в переписке.">Сообщения:</Hint>
      {items.map(({ id, number }) => (
        <Button
          key={id}
          variant="soft"
          size="small"
          aria-label={`Показать сообщение №${number}`}
          data-hint={`Показать сообщение №${number} в переписке.`}
          onClick={() => onOpen(id)}
        >
          №{number}
        </Button>
      ))}
    </span>
  );
}
