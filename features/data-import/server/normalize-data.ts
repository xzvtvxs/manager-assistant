import "server-only";
import type { Prisma } from "@/shared/server/generated/prisma/client";
import type { DialogsFile, PlayerRow } from "../schemas";
import { ImportError } from "./import-error";
import { parseDialogs } from "./parse-dialogs";
import { parsePlayers } from "./parse-players";

export interface NormalizedDialog {
  id: string;
  playerId: string;
  manager: string;
  channel: string;
  messages: (Omit<Prisma.MessageUncheckedCreateInput, "sentAt"> & { sentAt: Date })[];
}

export interface NormalizedData {
  asOf: string;
  players: Prisma.PlayerUncheckedCreateInput[];
  dialogs: NormalizedDialog[];
}

/** Время без часового пояса читается как UTC, чтобы порядок не зависел от настроек компьютера. */
function toSortableDate(raw: string): Date {
  return new Date(/(Z|[+-]\d{2}:\d{2})$/.test(raw) ? raw : `${raw}Z`);
}

function toPlayer(row: PlayerRow): Prisma.PlayerUncheckedCreateInput {
  return {
    id: row.player_id,
    brand: row.brand,
    geo: row.geo,
    language: row.language,
    status: row.status,
    manager: row.manager,
    vipSince: row.vip_since,
    accountStatus: row.account_status,
    deposits30dUsd: row.deposits_30d_usd,
    deposits30dCount: row.deposits_30d_count,
    depositsPrev30dUsd: row.deposits_prev_30d_usd,
    depositsPrev30dCount: row.deposits_prev_30d_count,
    lastDepositAt: row.last_deposit_at,
    failedDeposits7d: row.failed_deposits_7d,
    withdrawals30dUsd: row.withdrawals_30d_usd,
    lastWithdrawalAt: row.last_withdrawal_at,
    pendingWithdrawalUsd: row.pending_withdrawal_usd,
    bonuses30dUsd: row.bonuses_30d_usd,
    bonuses30dCount: row.bonuses_30d_count,
    lastLoginAt: row.last_login_at,
    birthday: row.birthday,
    favoriteGame: row.favorite_game,
  };
}

function toDialog(dialog: DialogsFile["dialogs"][number]): NormalizedDialog {
  return {
    id: dialog.dialog_id,
    playerId: dialog.player_id,
    manager: dialog.manager,
    channel: dialog.channel,
    messages: dialog.messages.map((message, position) => ({
      id: `${dialog.dialog_id}:${position}`,
      dialogId: dialog.dialog_id,
      position,
      author: message.from,
      sentAtRaw: message.sent_at,
      sentAt: toSortableDate(message.sent_at),
      text: message.text,
    })),
  };
}

function latestMessageDate(dialogs: NormalizedDialog[]): string | undefined {
  let latest: NormalizedDialog["messages"][number] | undefined;
  for (const message of dialogs.flatMap((dialog) => dialog.messages)) {
    if (!latest || message.sentAt > latest.sentAt) latest = message;
  }
  return latest?.sentAtRaw.slice(0, 10);
}

/** Проверяет оба файла целиком и бросает ImportError со всеми найденными ошибками. */
export function normalizeData(dialogsFile: Uint8Array, playersFile: Uint8Array): NormalizedData {
  const dialogsResult = parseDialogs(dialogsFile);
  const playersResult = parsePlayers(playersFile);
  if (dialogsResult.issues || playersResult.issues) {
    throw new ImportError([...(dialogsResult.issues ?? []), ...(playersResult.issues ?? [])]);
  }

  const players = playersResult.data.map(toPlayer);
  const dialogs = dialogsResult.data.dialogs.map(toDialog);
  const playerIds = new Set(players.map((player) => player.id));
  const issues = dialogs
    .filter((dialog) => !playerIds.has(dialog.playerId))
    .map((dialog) => `dialogs.json, диалог ${dialog.id}: игрока ${dialog.playerId} нет в players.csv`);

  const asOf = dialogsResult.data.as_of ?? latestMessageDate(dialogs);
  if (!asOf) issues.push("dialogs.json: нет ни as_of, ни сообщений, поэтому дату «сегодня» определить нельзя");
  if (!asOf || issues.length) throw new ImportError(issues);

  return { asOf, players, dialogs };
}
