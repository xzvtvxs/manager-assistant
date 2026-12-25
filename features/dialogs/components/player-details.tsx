import { formatDate } from "@/shared/lib/format-date";
import { formatUsd } from "@/shared/lib/format-usd";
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

export function PlayerProfile({ profile, defaultOpen }: { profile: Profile; defaultOpen: boolean }) {
  return (
    <details className={styles.details} open={defaultOpen}>
      <summary>
        Профиль: {text(profile.brand)} · {text(profile.status)} · аккаунт {text(profile.accountStatus)}
      </summary>
      <dl className={styles.list}>
        {rows(profile).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
