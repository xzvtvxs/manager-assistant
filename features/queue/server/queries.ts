import "server-only";
import { analysisState, closeInterruptedRuns, latestCompletedRunIds } from "@/features/analysis/server/queries";
import { restrictionReasons } from "@/features/analysis/server/safety";
import { contactWeek, isSelfExcluded, weekStatus } from "@/features/contacts/calculate";
import { currentReplyStatus, waitingSince } from "@/features/dialogs/waiting";
import { withoutMailings } from "@/features/mailings/message-id";
import { SIGNALS, type PriorityLevel } from "@/features/signals/criteria";
import { profileSignals } from "@/features/signals/rules";
import { appNow } from "@/shared/server/app-clock";
import type { Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";
import { amountAtRisk, compareUrgency, levelRank, SITUATION_LEVELS } from "../priority";
import type { QueueItem, QueueReason, QueueResponse } from "../types";

const playerInclude = {
  signalChecks: { where: { status: { not: "todo" } } },
  handoffs: { where: { status: { not: "resolved" } }, select: { id: true } },
  reminders: { where: { doneAt: null }, orderBy: { dueDate: "asc" }, take: 1, select: { dueDate: true } },
  dialogs: {
    where: { messages: { some: {} } },
    orderBy: { id: "asc" },
    include: {
      messages: {
        orderBy: [{ sentAt: "desc" }, { position: "desc" }],
        select: { id: true, author: true, sentAt: true, sentAtRaw: true, addedAt: true },
      },
      analysisRuns: { orderBy: { id: "desc" }, take: 1 },
    },
  },
} satisfies Prisma.PlayerInclude;

type QueuePlayer = Prisma.PlayerGetPayload<{ include: typeof playerInclude }>;

type CompletedRun = Prisma.AnalysisRunGetPayload<{ include: { situations: true; steps: true } }>;

/**
 * Последний успешный анализ каждого диалога. Он учитывается, даже если устарел или повтор не удался:
 * иначе критичный случай пропал бы из начала очереди.
 */
async function latestCompletedRuns(db: PrismaClient): Promise<Map<string, CompletedRun>> {
  const runs = await db.analysisRun.findMany({
    where: { id: { in: await latestCompletedRunIds(db) } },
    include: { situations: true, steps: true },
  });
  return new Map(runs.map((run) => [run.dialogId, run]));
}

/** Менеджеры из профиля и диалогов игрока. */
export const managersOf = (player: { manager: string | null; dialogs: { manager: string }[] }) => [
  ...new Set([player.manager, ...player.dialogs.map(({ manager }) => manager)].filter((name) => name !== null)),
];

const MINUTE_MS = 60_000;

/** Дольше всего ждущий диалог игрока. Самоисключённому не отвечают, поэтому он не ждёт. */
function waitingMinutes(
  player: QueuePlayer,
  dialogs: { dialog: QueuePlayer["dialogs"][number]; run: CompletedRun | undefined; state: string }[],
  now: Date,
): number | null {
  if (isSelfExcluded(player.accountStatus)) return null;
  const since = dialogs.flatMap(({ dialog, run, state }) => {
    const messages = withoutMailings(dialog.messages).reverse();
    const status = state === "completed" ? currentReplyStatus(run, messages.at(-1)) : null;
    return waitingSince(messages, status)?.getTime() ?? [];
  });
  return since.length > 0 ? Math.max(0, Math.floor((now.getTime() - Math.min(...since)) / MINUTE_MS)) : null;
}

/** Возвращает null, если по игроку сейчас нечего делать. */
function toQueueItem(player: QueuePlayer, runs: Map<string, CompletedRun>, asOf: string, now: Date) {
  const dialogs = player.dialogs.map((dialog) => ({
    dialog,
    run: runs.get(dialog.id),
    state: analysisState(dialog.inputFingerprint, dialog.analysisRuns[0]),
  }));
  const situations = dialogs.flatMap(({ run }) => run?.situations ?? []);
  const steps = dialogs.flatMap(({ run }) => run?.steps ?? []);
  const checked = new Set(player.signalChecks.map(({ rule, fingerprint }) => `${rule} ${fingerprint}`));
  const signals = profileSignals(player, asOf).filter(({ rule, fingerprint }) => !checked.has(`${rule} ${fingerprint}`));

  const situationReasons = dialogs.flatMap(({ dialog, run }) =>
    (run?.situations ?? [])
      .filter(({ status }) => status === "open")
      .map(({ type, summary }): QueueReason => ({
        kind: "situation",
        level: SITUATION_LEVELS[type],
        type,
        text: summary,
        dialogId: dialog.id,
      })),
  );
  const reasons: QueueReason[] = [
    ...situationReasons,
    ...signals.map(({ rule, level, facts }): QueueReason => ({
      kind: "signal",
      level,
      rule,
      text: facts,
      check: SIGNALS[rule].check,
    })),
  ].sort((a, b) => levelRank(a.level) - levelRank(b.level));

  const openSteps = steps.filter(({ status }) => status === "todo").length;
  const openHandoffs = player.handoffs.length;
  // Если менеджер сам написал первым, разбирать нечего, пока игрок не ответит.
  const needsAnalysis = dialogs.some(
    ({ dialog, state }) =>
      state !== "completed" && dialog.messages.some(({ author, addedAt }) => author === "player" || addedAt === null),
  );
  // Без плана отмечать нечего, поэтому игрока держат сами сигналы и ситуации выше низкого уровня.
  const unplannedWork =
    steps.length === 0 && (signals.length > 0 || situationReasons.some(({ level }) => level !== "low"));
  // Будущее напоминание не держит игрока в очереди: он вернётся в назначенный день.
  const reminderDue = player.reminders.find(({ dueDate }) => dueDate <= asOf)?.dueDate ?? null;
  if (openSteps === 0 && openHandoffs === 0 && !needsAnalysis && !unplannedWork && !reminderDue) return null;

  const isUnrated = dialogs.some(({ run }) => !run);
  const level: PriorityLevel | null = reasons[0]?.level ?? (isUnrated ? null : "low");
  const lastMessage = dialogs
    .flatMap(({ dialog }) => dialog.messages)
    .reduce<QueuePlayer["dialogs"][number]["messages"][number] | null>(
      (latest, message) => (latest && latest.sentAt >= message.sentAt ? latest : message),
      null,
    );

  const item: QueueItem = {
    playerId: player.id,
    managers: managersOf(player),
    level,
    reasons,
    restrictions: restrictionReasons(player, situations),
    ...amountAtRisk(player),
    lastMessageAt: lastMessage?.sentAtRaw ?? null,
    lastMessageAuthor: lastMessage?.author ?? null,
    waitingMinutes: waitingMinutes(player, dialogs, now),
    reminderDue,
    weekStatus: weekStatus(
      contactWeek(player.dialogs.flatMap(({ messages }) => messages), player.accountStatus, asOf),
    ),
    dialogs: dialogs.map(({ dialog: { id, channel }, state }) => ({ id, channel, analysisState: state })),
    openSteps,
    openHandoffs,
  };
  return { item, lastMessageTime: lastMessage?.sentAt.getTime() ?? null };
}

export interface QueueFilters {
  manager?: string;
  level?: PriorityLevel;
}

/** Активная очередь по срочности. Правила — в PLAN.md, этап 5, и в docs/product-overview.md. */
export async function getQueue(
  db: PrismaClient,
  { manager, level }: QueueFilters = {},
  clock = new Date(),
): Promise<QueueResponse> {
  await closeInterruptedRuns(db);
  const lastImport = await db.importRun.findFirst({ orderBy: { id: "desc" } });
  if (!lastImport) return { asOf: null, managers: [], items: [], players: [] };

  const [players, runs] = await Promise.all([
    db.player.findMany({ include: playerInclude }),
    latestCompletedRuns(db),
  ]);
  const { date: now } = appNow(lastImport.asOf, clock);
  const items = players
    .flatMap((player) => toQueueItem(player, runs, lastImport.asOf, now) ?? [])
    .filter(({ item }) => (!manager || item.managers.includes(manager)) && (!level || item.level === level))
    .sort((a, b) =>
      compareUrgency(
        { ...a.item, lastMessageTime: a.lastMessageTime },
        { ...b.item, lastMessageTime: b.lastMessageTime },
      ),
    )
    .map(({ item }) => item);

  return {
    asOf: lastImport.asOf,
    managers: [...new Set(players.flatMap(managersOf))].sort((a, b) => a.localeCompare(b, "ru")),
    items,
    players: players.map((player) => ({
      playerId: player.id,
      managers: managersOf(player),
      dialogs: player.dialogs.map(({ channel }) => ({ channel })),
    })),
  };
}
