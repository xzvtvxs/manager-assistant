import "server-only";
import { analysisState, closeInterruptedRuns } from "@/features/analysis/server/queries";
import { restrictionReasons } from "@/features/analysis/server/safety";
import { SIGNALS, type PriorityLevel } from "@/features/signals/criteria";
import { profileSignals } from "@/features/signals/rules";
import type { Prisma, PrismaClient } from "@/shared/server/generated/prisma/client";
import { amountAtRisk, compareUrgency, levelRank, SITUATION_LEVELS } from "../priority";
import type { QueueItem, QueueReason, QueueResponse } from "../types";

const playerInclude = {
  signalChecks: { where: { status: { not: "todo" } } },
  handoffs: { where: { status: { not: "resolved" } }, select: { id: true } },
  dialogs: {
    where: { messages: { some: {} } },
    orderBy: { id: "asc" },
    include: {
      messages: { orderBy: [{ sentAt: "desc" }, { position: "desc" }], take: 1 },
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
  const latest = await db.analysisRun.groupBy({ by: ["dialogId"], where: { status: "completed" }, _max: { id: true } });
  const runs = await db.analysisRun.findMany({
    where: { id: { in: latest.flatMap(({ _max }) => _max.id ?? []) } },
    include: { situations: true, steps: true },
  });
  return new Map(runs.map((run) => [run.dialogId, run]));
}

const managersOf = (player: QueuePlayer) => [
  ...new Set([player.manager, ...player.dialogs.map(({ manager }) => manager)].filter((name) => name !== null)),
];

/** Возвращает null, если по игроку сейчас нечего делать. */
function toQueueItem(player: QueuePlayer, runs: Map<string, CompletedRun>, asOf: string) {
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
  const needsAnalysis = dialogs.some(({ state }) => state !== "completed");
  // Без плана отмечать нечего, поэтому игрока держат сами сигналы и ситуации выше низкого уровня.
  const unplannedWork =
    steps.length === 0 && (signals.length > 0 || situationReasons.some(({ level }) => level !== "low"));
  if (openSteps === 0 && openHandoffs === 0 && !needsAnalysis && !unplannedWork) return null;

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
export async function getQueue(db: PrismaClient, { manager, level }: QueueFilters = {}): Promise<QueueResponse> {
  await closeInterruptedRuns(db);
  const lastImport = await db.importRun.findFirst({ orderBy: { id: "desc" } });
  if (!lastImport) return { asOf: null, managers: [], items: [] };

  const [players, runs] = await Promise.all([
    db.player.findMany({ include: playerInclude }),
    latestCompletedRuns(db),
  ]);
  const items = players
    .flatMap((player) => toQueueItem(player, runs, lastImport.asOf) ?? [])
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
  };
}
