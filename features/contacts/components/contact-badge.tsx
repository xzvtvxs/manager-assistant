import { Badge } from "@/shared/ui/badge";
import { CONTACT_GAP_HOURS } from "../calculate";
import type { Contact } from "../types";

const NUMBER_HINT = `Номер — по всей загруженной истории. Новый контакт начинается после паузы от ${CONTACT_GAP_HOURS} часов.`;

/** Без ответа игрока это попытка, а не полноценный контакт. Номер она всё равно занимает. */
export function ContactBadge({ contact: { number, hasPlayerMessage } }: { contact: Contact }) {
  return hasPlayerMessage ? (
    <Badge tone="success" hint={`Игрок писал в этой переписке. ${NUMBER_HINT}`}>{number}-й контакт</Badge>
  ) : (
    <Badge tone="medium" hint={`Вы написали, но игрок не ответил. ${NUMBER_HINT}`}>{number}-й контакт · попытка</Badge>
  );
}
