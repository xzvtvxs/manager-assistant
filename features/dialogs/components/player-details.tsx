import { formatDate } from "@/shared/lib/format-date";
import { formatUsd } from "@/shared/lib/format-usd";
import { Accordion } from "@/shared/ui/accordion";
import { Hint } from "@/shared/ui/hint";
import type { PlayerDetails } from "../types";
import styles from "./player-details.module.css";

type Profile = PlayerDetails["profile"];

const UNKNOWN = "неизвестно";
const text = (value: string | number | null) => value ?? UNKNOWN;
const date = (value: string | null) => (value === null ? UNKNOWN : formatDate(value));
const usd = (value: number | null) => (value === null ? UNKNOWN : formatUsd(value));
const sumAndCount = (sum: number | null, count: number | null) =>
  sum === null && count === null ? UNKNOWN : `${usd(sum)}, количество: ${text(count)}`;

const rows = (profile: Profile): [string, string | number][] => [
  ["Менеджер", text(profile.manager)],
  ["Регион", text(profile.geo)],
  ["Язык", text(profile.language)],
  ["VIP с", date(profile.vipSince)],
  ["Депозиты за 30 дней", sumAndCount(profile.deposits30dUsd, profile.deposits30dCount)],
  ["Депозиты за прошлые 30 дней", sumAndCount(profile.depositsPrev30dUsd, profile.depositsPrev30dCount)],
  ["Последний депозит", date(profile.lastDepositAt)],
  ["Неудачные депозиты за 7 дней", text(profile.failedDeposits7d)],
  ["Ожидает вывода", usd(profile.pendingWithdrawalUsd)],
  ["Выводы за 30 дней", usd(profile.withdrawals30dUsd)],
  ["Последний вывод", date(profile.lastWithdrawalAt)],
  ["Бонусы за 30 дней", sumAndCount(profile.bonuses30dUsd, profile.bonuses30dCount)],
  ["Последний вход", date(profile.lastLoginAt)],
  ["День рождения", date(profile.birthday)],
  ["Любимая игра", text(profile.favoriteGame)],
];

/** Поля, смысл которых не ясен из названия. */
const ROW_HINTS: Record<string, string> = {
  "VIP с": "Дата, с которой игрок в VIP-программе.",
  "Депозиты за 30 дней": "Сумма и число пополнений за последние 30 дней.",
  "Депозиты за прошлые 30 дней": "Те же данные за 30 дней до этого. По разнице видно, растут депозиты или падают.",
  "Неудачные депозиты за 7 дней": "Сколько раз пополнение не прошло. Частые отказы могут значить проблему с оплатой.",
  "Ожидает вывода": "Деньги, которые игрок запросил, но ещё не получил.",
  "Бонусы за 30 дней": "Сумма и число бонусов за последние 30 дней.",
};

export function PlayerProfile({ profile, defaultOpen }: { profile: Profile; defaultOpen: boolean }) {
  return (
    <Accordion
      className={styles.details}
      defaultOpen={defaultOpen}
      hint="Бренд, статус и состояние аккаунта. Нажмите, чтобы открыть или свернуть все данные профиля."
      title={`Профиль: ${text(profile.brand)} · ${text(profile.status)} · аккаунт ${text(profile.accountStatus)}`}
    >
      <dl className={styles.list}>
        {rows(profile).map(([name, value]) => (
          <div key={name}>
            <dt>{ROW_HINTS[name] ? <Hint text={ROW_HINTS[name]}>{name}</Hint> : name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Accordion>
  );
}
