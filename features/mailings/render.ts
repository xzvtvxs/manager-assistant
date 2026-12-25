import type { AudiencePlayer } from "./types";

type TextPlayer = Pick<AudiencePlayer, "language" | "brand" | "manager" | "favoriteGame">;

/** Что можно подставить в текст. Имён игроков в данных нет. */
export const PLACEHOLDERS = {
  "{игра}": { title: "любимая игра", value: (player: TextPlayer) => player.favoriteGame },
  "{бренд}": { title: "бренд", value: (player: TextPlayer) => player.brand },
  "{менеджер}": { title: "менеджер", value: (player: TextPlayer) => player.manager },
};

export interface MailingTexts {
  textRu: string;
  textEn: string;
}

/** Русский текст — игрокам с языком ru, всем остальным английский. */
export const isRussian = ({ language }: Pick<AudiencePlayer, "language">) => language?.trim().toLowerCase() === "ru";

/** Текст для игрока и причины, по которым его нельзя отправить. */
export function renderText(texts: MailingTexts, player: TextPlayer): { text: string; problems: string[] } {
  const template = (isRussian(player) ? texts.textRu : texts.textEn).trim();
  if (!template) return { text: "", problems: [`нет текста на ${isRussian(player) ? "русском" : "английском"}`] };

  const problems = new Set<string>();
  const text = template.replace(/\{[^{}]*\}/g, (token) => {
    const placeholder = Object.hasOwn(PLACEHOLDERS, token) ? PLACEHOLDERS[token as keyof typeof PLACEHOLDERS] : null;
    const value = placeholder?.value(player)?.trim();
    if (value) return value;
    problems.add(placeholder ? `в профиле не указано: ${placeholder.title}` : `неизвестная подстановка ${token}`);
    return token;
  });
  return { text, problems: [...problems] };
}
