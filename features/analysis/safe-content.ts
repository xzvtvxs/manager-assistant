/** Готовые тексты для режима ограничения и отписки. Они показываются вместо текста AI. */
interface Template {
  approach: string;
  ru: string;
  en: string;
}

export const SAFE_REPLIES = {
  stop: {
    approach: "Принять просьбу и передать её",
    ru: "Спасибо, что сказали об этом. Передаю вашу просьбу профильной команде и вернусь с подтверждением [уточнить срок]. Бонусы и предложения присылать не буду. Если захочется с кем-то поговорить, пришлю контакты бесплатной помощи [уточнить контакты для региона].",
    en: "Thank you for telling me. I'm passing your request to the right team and will come back with a confirmation [уточнить срок]. I won't send you any bonuses or offers. If you'd like to talk to someone, I can share free support contacts [уточнить контакты для региона].",
  },
  returnToPlay: {
    approach: "Принять желание вернуться и передать на решение",
    ru: "Вижу, что вы передумали и хотите продолжить. Недавно вы просили остановиться, поэтому такое решение принимает профильная команда. Передаю ей ваше сообщение и вернусь с ответом [уточнить срок]. Торопиться некуда, можно спокойно всё обдумать.",
    en: "I see you've changed your mind and want to continue. You recently asked to stop, so this decision is made by our specialist team. I'm passing your message to them and will come back with an answer [уточнить срок]. There's no rush, please take your time to think it over.",
  },
  returnCheckIn: {
    approach: "Спросить, что изменилось",
    ru: "Спасибо, что написали. Недавно вы говорили, что вам нужно остановиться, и мне важно убедиться, что с вами всё в порядке. Расскажете, что изменилось? Если захотите оставить паузу или поставить лимит, я передам просьбу профильной команде.",
    en: "Thanks for your message. You recently told me you needed to stop, and I want to make sure you're okay. Would you like to share what has changed? If you'd rather keep the break or set a limit, I'll pass that to the right team.",
  },
  issue: {
    approach: "Ответить на вопрос без предложений",
    ru: "Вижу ваш вопрос и уточняю его у профильного отдела. Вернусь с ответом [уточнить срок].",
    en: "I see your question and I'm checking it with the relevant team. I'll get back to you with an answer [уточнить срок].",
  },
  care: {
    approach: "Поддержать без предложений",
    ru: "Спасибо, что написали. Сейчас не буду предлагать бонусы и акции. Если захочется поговорить или понадобится помощь с аккаунтом, я на связи.",
    en: "Thanks for your message. I won't be offering bonuses or promotions right now. If you'd like to talk or need help with your account, I'm here.",
  },
  pause: {
    approach: "Предложить паузу или лимит",
    ru: "Если хотите сделать паузу или поставить лимит на депозиты, напишите, и я передам просьбу профильной команде. Решение за вами.",
    en: "If you'd like to take a break or set a deposit limit, let me know and I'll pass it to the right team. It's entirely up to you.",
  },
  optOut: {
    approach: "Подтвердить отписку",
    ru: "Понимаю. Передаю просьбу отключить рассылки и больше не буду присылать предложения. Если понадобится помощь с аккаунтом, напишите.",
    en: "Understood. I'm asking for the mailings to be turned off and won't send you any more offers. If you need help with your account, just message me.",
  },
} satisfies Record<string, Template>;

export const SAFE_STEPS = {
  noPromo: "Не предлагать бонусы и депозиты, проверить, что промо-рассылки отключены",
  selfExcluded: "Проверить, что самоисключение действует и рассылки отключены. Игроку не писать",
  limitActive: "Проверить, что лимит или самоисключение действует",
  returnToPlay: "Не обещать доступ к игре и не поощрять возврат, пока решение не примет отдел ответственной игры",
  handoffReturn: "Передать желание игрока вернуться в отдел ответственной игры",
  reply: "Ответить игроку по готовому шаблону",
  handoffResponsible: "Передать случай в отдел ответственной игры",
  handoffIssue: "Передать вопрос игрока в профильный отдел",
  followUp: "Вернуться позже: проверить, что просьба выполнена и вопрос закрыт",
  optOut: "Отключить игроку промо-рассылки",
};
