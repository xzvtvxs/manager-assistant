import type { ReactNode } from "react";
import type { NoteView } from "@/features/dialogs/types";
import { Badge } from "@/shared/ui/badge";
import { Card } from "@/shared/ui/card";
import { Hint } from "@/shared/ui/hint";
import { NOTE_CATEGORY_TITLES, NOTE_KIND_TITLES } from "../criteria";
import { NOTE_CATEGORY_HINTS, NOTE_KIND_HINTS } from "../hints";
import { EvidenceLinks } from "./evidence-link";
import styles from "./finding-card.module.css";

interface Props {
  note: NoteView;
  messageOrder: string[];
  onOpenMessage: (messageId: string) => void;
  /** Решение тимлида. */
  children: ReactNode;
}

export function FindingCard({ note, messageOrder, onOpenMessage, children }: Props) {
  const { kind, category, summary, explanation, messageIds } = note;
  return (
    <Card as="li">
      <p className={styles.badges}>
        <Hint text={NOTE_KIND_HINTS[kind]}>
          <Badge tone={kind === "issue" ? "high" : "success"}>{NOTE_KIND_TITLES[kind]}</Badge>
        </Hint>
        <Hint text={NOTE_CATEGORY_HINTS[category]}>
          <Badge>{NOTE_CATEGORY_TITLES[category]}</Badge>
        </Hint>
      </p>
      <strong>{summary}</strong>
      <p>{explanation}</p>
      <EvidenceLinks messageIds={messageIds} order={messageOrder} onOpen={onOpenMessage} />
      {children}
    </Card>
  );
}
