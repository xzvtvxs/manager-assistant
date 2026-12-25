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
      Сообщения:
      {items.map(({ id, number }) => (
        <button key={id} type="button" aria-label={`Показать сообщение №${number}`} onClick={() => onOpen(id)}>
          №{number}
        </button>
      ))}
    </span>
  );
}
