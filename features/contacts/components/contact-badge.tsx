import { Badge } from "@/shared/ui/badge";
import { CONTACT_GAP_HOURS } from "../calculate";
import type { Contact } from "../types";

const NUMBER_HINT = `Сообщения подряд считаются одним контактом, а после ${CONTACT_GAP_HOURS} часов тишины начинается следующий. Счёт идёт с первого сообщения в истории.`;

/** Без ответа игрока это попытка, а не полноценный контакт. Номер она всё равно занимает. */
export function ContactBadge({ contact: { number, hasPlayerMessage } }: { contact: Contact }) {
  return hasPlayerMessage ? (
    <Badge tone="success" hint={`Контакт состоялся: игрок вам писал. ${NUMBER_HINT}`}>{number}-й контакт</Badge>
  ) : (
    <Badge tone="medium" hint={`Вы написали, но игрок не ответил. ${NUMBER_HINT}`}>{number}-й контакт · попытка</Badge>
  );
}
