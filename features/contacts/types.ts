export interface Contact {
  /** Порядковый номер за всю загруженную историю, с единицы. */
  number: number;
  /** Строки времени из файла: первое и последнее сообщение. */
  startedAt: string;
  endedAt: string;
  /** Игрок написал хотя бы одно сообщение. Иначе это только попытка контакта. */
  hasPlayerMessage: boolean;
}

/** needed — контакта не было, attempt — были только попытки без ответа игрока, forbidden — писать нельзя. */
export type WeekStatus = "needed" | "attempt" | "done" | "forbidden";

/** Контакты с игроком за неделю, в которую попадает дата «сегодня». */
export interface ContactWeek {
  /** Понедельник и воскресенье, YYYY-MM-DD. */
  weekStart: string;
  weekEnd: string;
  /** Контакты этой недели по порядку. */
  contacts: Contact[];
  /** Сколько контактов было до этой недели. */
  previousCount: number;
  /** Последний контакт за всю историю. null — контактов не было. */
  lastContactAt: string | null;
  /** Игрок самоисключён: писать ему нельзя. */
  isForbidden: boolean;
}

export interface PlayerContacts extends ContactWeek {
  playerId: string;
  managers: string[];
}

export interface ContactsResponse {
  /** Дата «сегодня», YYYY-MM-DD. null — данные ещё не загружены. */
  asOf: string | null;
  players: PlayerContacts[];
}
