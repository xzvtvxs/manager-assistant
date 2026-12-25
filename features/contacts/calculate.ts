import type { MessageAuthor } from "@/shared/server/generated/prisma/enums";
import type { Contact, ContactWeek, WeekStatus } from "./types";

/** Сообщения с меньшей паузой — один контакт, даже если переписка перешла за полночь или в другой канал. */
export const CONTACT_GAP_HOURS = 12;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

interface ContactMessage {
  author: MessageAuthor;
  sentAt: Date;
  sentAtRaw: string;
}

/** Неделя с понедельника по воскресенье, в которую попадает дата. */
export function weekOf(date: string): { weekStart: string; weekEnd: string } {
  const time = Date.parse(date);
  const monday = time - ((new Date(time).getUTCDay() + 6) % 7) * DAY_MS;
  const toDate = (value: number) => new Date(value).toISOString().slice(0, 10);
  return { weekStart: toDate(monday), weekEnd: toDate(monday + 6 * DAY_MS) };
}

/** Делит всю переписку с игроком на контакты и нумерует их по порядку. */
export function splitContacts(messages: ContactMessage[]): Contact[] {
  const contacts: Contact[] = [];
  let previousTime = -Infinity;
  for (const { author, sentAt, sentAtRaw } of [...messages].sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())) {
    if (sentAt.getTime() - previousTime >= CONTACT_GAP_HOURS * HOUR_MS) {
      contacts.push({ number: contacts.length + 1, startedAt: sentAtRaw, endedAt: sentAtRaw, hasPlayerMessage: false });
    }
    const contact = contacts[contacts.length - 1];
    contact.endedAt = sentAtRaw;
    contact.hasPlayerMessage ||= author === "player";
    previousTime = sentAt.getTime();
  }
  return contacts;
}

/** Игрок сам закрыл себе доступ к услугам: писать ему нельзя. */
export const isSelfExcluded = (accountStatus: string | null) => accountStatus?.trim() === "self_excluded";

/** Контакт, начатый в воскресенье и продолженный в понедельник, относится к обеим неделям. */
export function contactWeek(messages: ContactMessage[], accountStatus: string | null, asOf: string): ContactWeek {
  const { weekStart, weekEnd } = weekOf(asOf);
  const contacts = splitContacts(messages);
  const isBefore = ({ endedAt }: Contact) => endedAt.slice(0, 10) < weekStart;
  return {
    weekStart,
    weekEnd,
    contacts: contacts.filter((contact) => !isBefore(contact) && contact.startedAt.slice(0, 10) <= weekEnd),
    previousCount: contacts.filter(isBefore).length,
    lastContactAt: contacts.at(-1)?.endedAt ?? null,
    isForbidden: isSelfExcluded(accountStatus),
  };
}

export function weekStatus({ contacts, isForbidden }: Pick<ContactWeek, "contacts" | "isForbidden">): WeekStatus {
  if (contacts.length === 0) return isForbidden ? "forbidden" : "needed";
  return contacts.some(({ hasPlayerMessage }) => hasPlayerMessage) ? "done" : "attempt";
}
